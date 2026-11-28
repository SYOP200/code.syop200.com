## Code dump website template
I made this for [code.syop200.com](https://code.syop200.com) but realized this might also be useful for other devs. Provided is the full source code - nothing cut.

## Use It
First, download the source code:
```bash
git clone https://github.com/SYOP200/code.syop200.com
```
And then edit `script.js` so it uses your GitHub username, it is right on top and easy to see.
*Replace SYOP200* and then you are pretty much done! You can customize the folders so you add your own code. The script pulls from GitHub for you. You can also add on your Gitlab or Gitbucket API too.

### Adding files
First, make a new folder in `projects/` with your project name <br>

and then declare it in `projects.json`:
```json
[
  "example/index.html",
  "tools/index.html",
  "websites/index.html",
  "project_name/main_file_name"
]
```
Replace `project_name` with the folder name you made (exactly), and then replace `main_file_name` with the main file in the folder. <br>
For example, `index.html`

## Styling
Currently, there is no styling for the site, but you can easily add a `style.css` or embedded css style in the `.html` files


<br>

**Thank You!!!** <br>
I hope this helped someone somewhere
