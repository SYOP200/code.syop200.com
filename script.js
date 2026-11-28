const USER = "SYOP200";
const API = "https://api.github.com";
const IMG = /\.(png|jpe?g|gif|svg|webp|ico)$/i;

const tree = document.getElementById("tree");
const pathEl = document.getElementById("path");
const viewer = document.getElementById("viewer");

function esc(s) {
  return String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
}

async function api(path) {
  const res = await fetch(API + path);
  if (!res.ok) throw new Error(res.status === 403 ? "rate limited, try again later" : "error " + res.status);
  return res.json();
}

// folder = <details> that loads its children the first time it is opened
function makeFolder(name, load) {
  const d = document.createElement("details");
  const s = document.createElement("summary");
  const box = document.createElement("ul");
  let loaded = false;
  s.textContent = "📁 " + name;
  d.append(s, box);
  d.addEventListener("toggle", async () => {
    s.textContent = (d.open ? "📂 " : "📁 ") + name;
    if (!d.open || loaded) return;
    loaded = true;
    box.innerHTML = "<li>loading...</li>";
    try {
      box.innerHTML = "";
      await load(box);
      if (!box.children.length) box.innerHTML = "<li>empty</li>";
    } catch (e) {
      loaded = false;
      box.innerHTML = "<li>" + esc(e.message) + "</li>";
    }
  });
  return d;
}

function fileLink(name, hash, onOpen) {
  const a = document.createElement("a");
  a.href = "#" + hash;
  a.textContent = "📄 " + name;
  a.addEventListener("click", e => {
    e.preventDefault();
    onOpen();
  });
  return a;
}

function sortItems(items) {
  return items.sort((a, b) => a.type === b.type ? a.name.localeCompare(b.name) : a.type === "dir" ? -1 : 1);
}

async function showText(url, size) {
  if (IMG.test(url)) {
    viewer.innerHTML = `<img src="${esc(url)}" alt="">`;
    return;
  }
  if (size > 500000) {
    viewer.textContent = "file too large, use the raw link";
    return;
  }
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(res.status);
    viewer.textContent = await res.text();
  } catch (e) {
    viewer.textContent = "could not load file";
  }
}

/* ---------- local projects (this site) ---------- */

let manifest = null;

async function getManifest() {
  if (manifest) return manifest;
  try {
    const res = await fetch("projects.json", { cache: "no-cache" });
    manifest = res.ok ? await res.json() : [];
  } catch (e) {
    manifest = [];
  }
  return manifest;
}

// 1) try the web server's directory listing, 2) fall back to projects.json
async function listLocal(dir) {
  try {
    const res = await fetch(dir + "/", { cache: "no-cache" });
    if (res.ok) {
      const html = await res.text();
      if (/index of|directory listing/i.test(html)) {
        const doc = new DOMParser().parseFromString(html, "text/html");
        const out = [];
        for (const a of doc.querySelectorAll("a[href]")) {
          let h = a.getAttribute("href");
          if (!h || /^([?#\/.]{1,2}$|\?|#|\/|\.\.|[a-z]+:)/i.test(h)) continue;
          h = decodeURIComponent(h.replace(/^\.\//, ""));
          out.push({ name: h.replace(/\/$/, ""), type: h.endsWith("/") ? "dir" : "file" });
        }
        if (out.length) return out;
      }
    }
  } catch (e) {}

  const prefix = dir === "projects" ? "" : dir.slice("projects/".length);
  const names = new Map();
  for (const f of await getManifest()) {
    if (prefix && !f.startsWith(prefix + "/")) continue;
    const rest = prefix ? f.slice(prefix.length + 1) : f;
    const parts = rest.split("/");
    names.set(parts[0], parts.length > 1 ? "dir" : "file");
  }
  return [...names].map(([name, type]) => ({ name, type }));
}

async function addLocal(ul, dir) {
  for (const item of sortItems(await listLocal(dir))) {
    const path = dir + "/" + item.name;
    const li = document.createElement("li");
    if (item.type === "dir") {
      li.append(makeFolder(item.name, box => addLocal(box, path)));
    } else {
      li.append(fileLink(item.name, path, () => openLocal(path)));
    }
    ul.append(li);
  }
}

function openLocal(path) {
  history.replaceState(null, "", "#" + path);
  pathEl.innerHTML = `<b>${esc(path)}</b> - <a href="${esc(path)}">open</a>`;
  viewer.textContent = "loading...";
  showText(path, 0);
}

/* ---------- github repos ---------- */

async function addRepoEntries(ul, repo, items) {
  for (const item of sortItems(items)) {
    const li = document.createElement("li");
    if (item.type === "dir") {
      li.append(makeFolder(item.name, async box => {
        addRepoEntries(box, repo, await api(`/repos/${USER}/${repo}/contents/${item.path}`));
      }));
    } else {
      li.append(fileLink(item.name, "repos/" + repo + "/" + item.path, () => openRepoFile(repo, item)));
    }
    ul.append(li);
  }
}

function openRepoFile(repo, item) {
  history.replaceState(null, "", "#repos/" + repo + "/" + item.path);
  pathEl.innerHTML = `<b>${esc(repo + "/" + item.path)}</b> (${item.size} bytes) - <a href="${esc(item.html_url)}">github</a> | <a href="${esc(item.download_url)}">raw</a>`;
  viewer.textContent = "loading...";
  showText(item.download_url, item.size);
}

/* ---------- deep links ---------- */

async function openFromHash() {
  const h = decodeURIComponent(location.hash.slice(1));
  if (h.startsWith("projects/")) return openLocal(h);
  if (h.startsWith("repos/")) {
    const rest = h.slice("repos/".length);
    const i = rest.indexOf("/");
    if (i < 1) return;
    try {
      const item = await api(`/repos/${USER}/${rest.slice(0, i)}/contents/${rest.slice(i + 1)}`);
      if (item && item.type === "file") openRepoFile(rest.slice(0, i), item);
    } catch (e) {
      viewer.textContent = "could not open " + h;
    }
  }
}

/* ---------- root ---------- */

const projects = document.createElement("li");
projects.append(makeFolder("projects", box => addLocal(box, "projects")));

const repos = document.createElement("li");
repos.append(makeFolder("repos", async box => {
  const list = await api(`/users/${USER}/repos?per_page=100&sort=pushed`);
  for (const r of list.filter(r => !r.fork)) {
    const li = document.createElement("li");
    li.append(makeFolder(r.name, async inner => {
      addRepoEntries(inner, r.name, await api(`/repos/${USER}/${r.name}/contents`));
    }));
    box.append(li);
  }
}));

tree.append(projects, repos);
openFromHash();