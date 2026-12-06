# xuanphinguyen.github.io

Personal site, built by GitHub Pages with Jekyll. The look is the **Night Lab** theme
(light by default, dark toggle). The original academicpages notes follow below.

## Editing the site

| To change | Edit |
| --- | --- |
| Bio, role line | `_pages/home.md` |
| Top nav, profile links, footer, ⌘K search shortcuts | `nightlab:` block in `_config.yml` |
| Experience | `_data/experience.yml` |
| Changelog | `_data/news.yml` |
| Research threads (publication filters) | `_data/topics.yml` |
| A paper | its file in `_publications/`: `short`, `venue_short`, `year`, `topic`, `first_author`, `selected` (shows under "selected work"), `blurb`, `link` |
| Awards, service and talks | `entries:` in `_pages/awards.md`, `_pages/contributions.md` |
| Styles | `assets/css/nightlab.css` (theme), `assets/css/figures.css` (figures) |
| Layouts | `_layouts/nl-*.html`, `_includes/nl/` |

## Writing a blog

Add `_posts/YYYY-MM-DD-slug.md`. It appears at `/blog/slug/`, at the top of the homepage
Blogs section, in the search palette and in `/feed.xml`.

```yaml
---
title: My result
kicker: Research note · Topic           # small line above the title
dek: One-sentence summary shown under the title and on the homepage.
tags: [RL, Agents]
math: true                              # loads KaTeX
scripts: [/assets/posts/my-result/data.js]   # data your figures read
hero: { fig: swarm, attrs: { compact: "true", height: "104" }, caption: "..." }
stats:
  - { v: "0.39 → 0.97", l: "what the number means" }
card:                                   # optional figure on the homepage panel
  fig: swarm
  attrs: { compact: "true", height: "96" }
  caption: live figure from the post
---
```

- Math: `$$x$$` inline, `$$ … $$` on its own lines for a display equation.
- Sections: every `## Heading` becomes a numbered entry in the post's contents list.
- Figures: `<figure class="fig fig-wide"><div data-fig="penalty"></div><figcaption>…</figcaption></figure>`.
  Built-in figures live in `assets/js/figures.js` (`swarm`, `penalty`, `evals`, `group`, `topology`, `spark`);
  add new ones there and register them in `REG`. Colors come from `--fx-*` tokens, so they follow the theme.
- Margin notes: `<sup class="sn-ref"><a href="#sn1" id="sn1-ref">1</a></sup>` in the text, then
  `<aside class="sidenote" id="sn1"><sup>1</sup> Note text.</aside>` after the paragraph.
- A post published elsewhere: give it `external_url`, `redirect_to` (same URL) and `source`, and no body.
- `styles: [/assets/posts/<slug>/post.css]` adds a stylesheet for one post; `scripts:` load after `assets/js/figures.js`, so a post can add its own figures with `Figures.register("name", (host, opts) => {...})` and use them as `<div data-fig="name"></div>` (see `assets/posts/collective-intelligence-rl/report-figs.js`).
- `card.scripts` lists only the data the homepage panel's figure needs, so the homepage doesn't load the whole post's scripts.
- `featured: true` keeps a post as the big panel on the homepage even when newer posts exist.
- `thumb: /assets/posts/<slug>/image.png` (+ `thumb_alt`) shows a picture when a row in the Blogs list expands on hover.
- `date_label: "2026"` replaces the month shown for a post whose exact date is unknown; the filename date still sets its order.

---

A Github Pages template for academic websites. This was forked (then detached) by [Stuart Geiger](https://github.com/staeiou) from the [Minimal Mistakes Jekyll Theme](https://mmistakes.github.io/minimal-mistakes/), which is © 2016 Michael Rose and released under the MIT License. See LICENSE.md.

I think I've got things running smoothly and fixed some major bugs, but feel free to file issues or make pull requests if you want to improve the generic template / theme.

### Note: if you are using this repo and now get a notification about a security vulnerability, delete the Gemfile.lock file. 

# Instructions

1. Register a GitHub account if you don't have one and confirm your e-mail (required!)
1. Fork [this repository](https://github.com/academicpages/academicpages.github.io) by clicking the "fork" button in the top right. 
1. Go to the repository's settings (rightmost item in the tabs that start with "Code", should be below "Unwatch"). Rename the repository "[your GitHub username].github.io", which will also be your website's URL.
1. Set site-wide configuration and create content & metadata (see below -- also see [this set of diffs](http://archive.is/3TPas) showing what files were changed to set up [an example site](https://getorg-testacct.github.io) for a user with the username "getorg-testacct")
1. Upload any files (like PDFs, .zip files, etc.) to the files/ directory. They will appear at https://[your GitHub username].github.io/files/example.pdf.  
1. Check status by going to the repository settings, in the "GitHub pages" section
1. (Optional) Use the Jupyter notebooks or python scripts in the `markdown_generator` folder to generate markdown files for publications and talks from a TSV file.

See more info at https://academicpages.github.io/

## To run locally (not on GitHub Pages, to serve on your own computer)

1. Clone the repository and made updates as detailed above
1. Make sure you have ruby-dev, bundler, and nodejs installed: `sudo apt install ruby-dev ruby-bundler nodejs`
1. Run `bundle clean` to clean up the directory (no need to run `--force`)
1. Run `bundle install` to install ruby dependencies. If you get errors, delete Gemfile.lock and try again.
1. Run `bundle exec jekyll liveserve` to generate the HTML and serve it from `localhost:4000` the local server will automatically rebuild and refresh the pages on change.

# Changelog -- bugfixes and enhancements

There is one logistical issue with a ready-to-fork template theme like academic pages that makes it a little tricky to get bug fixes and updates to the core theme. If you fork this repository, customize it, then pull again, you'll probably get merge conflicts. If you want to save your various .yml configuration files and markdown files, you can delete the repository and fork it again. Or you can manually patch. 

To support this, all changes to the underlying code appear as a closed issue with the tag 'code change' -- get the list [here](https://github.com/academicpages/academicpages.github.io/issues?q=is%3Aclosed%20is%3Aissue%20label%3A%22code%20change%22%20). Each issue thread includes a comment linking to the single commit or a diff across multiple commits, so those with forked repositories can easily identify what they need to patch.
