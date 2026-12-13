# Blog posts

Every `.md` file in this folder becomes a post on the site at `/blog/<file-name>`. To add a new post, you just add one new file. This README is ignored by the build.

## Add a post

1. Create a new file in this folder. Name it with the URL you want, in lowercase with hyphens, for example `how-to-get-more-google-reviews.md`. That post will live at `xyloradigital.com/blog/how-to-get-more-google-reviews`.
2. Paste this at the top and fill it in:

   ```markdown
   ---
   title: "How to get more Google reviews"
   description: "One or two sentences, about 150 characters. Shown on the blog page and in Google results."
   date: 2026-12-10
   author: Julian Rothery McWilliam
   tags: [google, reviews, local seo]
   cover: images/google-reviews.jpg
   coverAlt: "A phone showing a five-star Google review"
   ---

   Your post starts here, written in Markdown.
   ```

3. Write the post below the second `---` line. Use `##` for section headings (the title is already the page's main heading, so don't use a single `#`).
4. Commit and push. Vercel builds the post and adds it to the blog page, `sitemap.xml`, the RSS feed (`/blog/rss.xml`) and the "Recent posts" list in `llms.txt`. You don't need to do anything else.

## Fields

| Field | Required | Notes |
| --- | --- | --- |
| `title` | Yes | Post title, shown as the page's H1 and in the blog list. Without `seoTitle`, the title tag becomes "Title \| Xylora Digital". Wrap it in quotes if it has a colon. |
| `seoTitle` | No | Full browser and social title. Used verbatim for the `<title>` tag, `og:title` and `twitter:title`, with no " \| Xylora Digital" suffix added. The H1 stays `title`. |
| `description` | Yes | Used for the meta description, social cards and the blog list. Keep it under about 155 characters. |
| `date` | Yes | Publish date as `YYYY-MM-DD`. Posts are listed newest first. |
| `author` | Yes | Name shown on the post and in the Article schema. |
| `tags` | Yes | A list, for example `[seo, websites]`. |
| `cover` | No | Path to an image in `images/`, for example `images/my-cover.jpg`. Shown on the blog page, at the top of the post, and on social shares. Leave it out and shares use the site image at `/images/blog-og.png`. Set `cover` when this post should use its own image. |
| `coverAlt` | No | Describes the cover image for screen readers. Defaults to the title. |
| `updated` | No | `YYYY-MM-DD` if you make a meaningful edit later. |
| `slug` | No | Overrides the URL if you don't want to use the file name. |

## Images

- Put images in `content/blog/images/`. JPG or PNG at least 1280 px wide works best, and 1600 × 900 (16:9) is ideal for covers.
- The build resizes them automatically into small WebP files and makes a 1200 × 630 version of the cover for Facebook, LinkedIn and X. You don't need to compress them yourself.
- To add an image inside a post, write `![Describe the image](images/my-photo.jpg)`. Add a caption with `![Describe the image](images/my-photo.jpg "Caption text")`.

## Checking before you publish

- Run `npm run build` locally to catch mistakes. The build stops with a clear message if a required field is missing, a date is wrong or two posts share a URL.
- Push to a branch (not `main`) to get a Vercel preview link and check the post on your phone first.
- To remove a post, delete its file (and its images). The page, sitemap entry and RSS item disappear on the next deploy.

## Writing style

Use Australian spelling (optimise, colour, organise, centre) to match the rest of the site.
