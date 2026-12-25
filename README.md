# Serving the site
1. Run: $ bundle exec jekyll serve
	a. This will usually serve at: http://127.0.0.1:4000/
	b. Any changes to the files will be automatically updated.

# Adding a field note
Add one Markdown file to `_posts`, named like `2026-01-31-short-title.md`. The home page, Field Notes, the search and the counts pick it up on their own. Its address is /2026/01/short-title/, and it only needs a title:

```yaml
---
title: Nesting Chickadees
---
```

The rest is optional:
* `tags`: the labels under the title, like `[Birds, Backyard]`.
* `blurb`: the sentence on its card. Without one, the card has the start of the note.
* `blurb_more`: a second sentence, for the wide card the newest note gets on Field Notes.
* `card`: the picture on its card, one of the names in `_data/pictures.yml`. Without one, it gets a bird.
* `short_title`: a shorter title for the card.
* `topic`: moves the note to that topic's list under "From the archive". A new topic gets a list of its own.
* `hidden: true`: keeps the note off the home page and Field Notes. Its address and the search still work.

Code goes between ` ``` ` lines, with the language after the first three (`_data/languages.yml` has the names on the bar above the code). For a file name on the bar instead, put `{: data-label="app.py"}` on the line after the code.

# Changing the other pages
* My Work, Projects, the menu: `_data/work.yml`, `_data/projects.yml`, `_data/menu.yml`. The home page shows the jobs and projects that have a `home` line.
* The forest pictures at the top: `_data/scenes.yml` has the file, size and description of each. A page picks one with `scene` in its front matter. To swap a picture, for spring or another season, add the new file to `assets/imgs/scenes` and change its line there.
* The look: `assets/site.css` for the whole site, and `assets/my-styles.css` for the bird yard.

# Checking the bird yard
`_test/yard.js` opens /wi-birds/ in a hidden browser, calls in every critter and scene, and fails if anything breaks or gets stuck. GitHub runs it on every pull request that touches the yard. To run it yourself (needs Node):
1. Run: $ bundle exec jekyll build
2. Run: $ npm install --no-save playwright && npx playwright install chromium
3. Run: $ node _test/yard.js

# Resources
* https://devhints.io/jekyll
* https://github.com/jekyll/minima

# Installation
1. Install Ruby and Bundler
2. Install Jekyll
	1. $ bundle init
	2. $ bundle config set --local path 'vendor/bundle'
	3. $ bundle add jekyll
3. Add Jekyll site: $ bundle exec jekyll new --force --skip-bundle .
4. Install dependencies: $ bundle install
5. Run commands under "Serving the site"

# Symbols to replace
* “ => "
* ” => "
* ’ => '
* &#8220; => "
* &#8221; => "
* &lt; => <
* &gt; => >
* &#8217; => '