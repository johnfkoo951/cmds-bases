# CMDS Bases

🇬🇧 English | [🇰🇷 한국어](README.ko.md)

More ways to look at an Obsidian Base. Each view draws your notes as the thing they are about: book notes as a shelf of real spines, Bible study notes as the 66 books of the Bible. The bookshelf can also be published to the web.

![A Base of book notes switched from a table to a shelf of spines](docs/table-to-shelf.webp)

## What is in here

| Part | Folder | What it does |
|---|---|---|
| Clipper templates | `templates/` | Obsidian Web Clipper templates that read a Yes24 book page into properties: size, pages, binding, cover and spine photo. A Kyobo template is included for reference |
| Obsidian plugin | `src/` | A **Bookshelf** view and a **Bible shelf** view for Bases, and a command that publishes the bookshelf |
| Website | `web/` | The published shelf: filter by topic, keyword, recommender, rating and more, pull a book out, leave a comment |
| Shared code | `core/` | Reading notes, sizes, colours, filters and the spine styles both sides use |
| Database | `supabase/` | One SQL migration: shelves, comments, reports, publishing keys |

## Bookshelf

Book notes as spines, each drawn to its actual size in millimetres.

![A spine clicked on the shelf turns into the whole book](docs/pull-out-a-book.webp)

- A spine photo is used when the note has one (`spine_url`). Without it the title is lettered on a colour taken from the cover.
- Width, height and thickness come from `bookWidth`, `bookHeight` and `bookThickness` in millimetres. When there is a spine photo, the spine is drawn in the photo's own proportions, because bookstores often round the thickness they list. With neither, thickness is estimated from the page count and marked as a guess.
- Click a book to pull it out: it turns from spine to cover, with its sizes drawn beside it. Drag to turn it.
- Sorting, grouping and filtering are the Base's own. Without a sort, books stand by topic, then author, then height.

| | |
|---|---|
| ![Spines on shelves in the dark theme](docs/shelf-dark.jpg) Spine photos in their own proportions | ![A close look at a few spines](docs/shelf-close.jpg) Any scale, from a wall of books to a close look |
| ![Books grouped by subject](docs/shelf-by-subject.jpg) Grouped by a property, here the subject | ![Classics without photos, lettered on coloured cloth](docs/shelf-without-photos.jpg) No photos needed: the title on a colour, the thickness from the page count |

## Bible shelf

![Chapters of the Bible shelf opened one after another](docs/bible-shelf.webp)

The 66 books of the Bible as spines, one band a chapter, darker where more of your notes are. It shows at a glance what you have read closely and what you have not opened yet.

- It reads what study notes usually have: tags such as `#John3`, `#bible/John/3` or `#요한복음3`, and links such as `[[John 3]]` or `[[John 3#16]]`. English and Korean names and common short forms work. A property with the passage written out (`Luke 1:46-56`, `창세기 1-3장`) can be chosen in the view's settings.
- Click a chapter to see its notes, or start a new one there. Arrow keys walk the shelf and the chapters.
- Group the Base by year or speaker and each group gets a shelf of its own.
- Nothing from this view is published. The publishing command only takes books from the Bookshelf view.
- **Create a Bible shelf Base** makes one to start from. Add a folder or tag filter, so that only your study notes are counted.

| | |
|---|---|
| ![The notes on John 3](docs/bible-chapter.jpg) The notes on one chapter | ![A shelf for each year](docs/bible-years.jpg) Grouped by year |
| ![The whole Bible shelf in the light theme](docs/bible-light.jpg) The light theme | ![The whole Bible shelf in the dark theme](docs/bible-dark.jpg) The dark theme |

The study notes in these pictures are made up.

## On a phone

Both views fit a narrow screen too. These pictures were taken in Obsidian's mobile mode on a computer.

<img src="docs/phone-shelf.jpg" width="250" alt="The bookshelf on a phone"> <img src="docs/phone-book.jpg" width="250" alt="A book pulled out on a phone"> <img src="docs/phone-bible.jpg" width="250" alt="The Bible shelf on a phone">

## The shelf on the web

![A published shelf with one book open](docs/web-book.jpg)

One command publishes the bookshelf to [books.cmdspace.work](https://books.cmdspace.work), where it can be filtered by topic, keyword and cover colour, and others can leave comments.

## Install the plugin

Open its page in the [community directory](https://community.obsidian.md/plugins/cmds-bases) and press **Add to Obsidian**, or search for "CMDS Bases" in Settings → Community plugins → Browse. By hand: download `main.js`, `manifest.json` and `styles.css` from a release into `.obsidian/plugins/cmds-bases/`, then press the reload button beside **Installed plugins** and turn it on. Until it is on, a Base with one of these views says `Unknown view type`. Obsidian 1.11.4 or newer.

## Coming from CMDS Bookshelf

CMDS Bases is the next version of CMDS Bookshelf under a name that fits more than one view. CMDS Bookshelf gets no more updates.

1. Install CMDS Bases and turn it on. On its first run it copies the settings CMDS Bookshelf had saved, so the publishing key does not have to be entered again.
2. Turn CMDS Bookshelf off, or uninstall it, and restart Obsidian. With both on, Obsidian reports that the view is registered twice.

Bases you already made keep working without changes. Hotkeys set for the old commands have to be set again.

## What leaves your vault

Nothing, until you run **Publish this bookshelf**. Then: title, authors, publisher, size, pages, category, keywords, tags, reading status, rating, the `myComment` property, picture addresses, and the summary lines if you leave that on. The note body, the publisher's description, the table of contents and excerpts are never sent. Notes with `private: true` are skipped. Names of people who recommended books are left out unless you turn them on. The publishing key is kept in Obsidian's secret storage.

## Network use and accounts

- **Pictures.** The shelf view loads covers and spines from the addresses in your notes (`cover_url`, `spine_url`), usually a bookstore such as `image.yes24.com`. The first time it sees a picture it also reads its colour and proportions, and keeps the result in the plugin's own data file.
- **Publishing, optional.** Only the command **Publish this bookshelf** sends anything, and only to the website in the settings, `https://books.cmdspace.work` unless you change it. Publishing needs a free account there (Google sign-in) and a key you make on its My page. The shelf view itself needs no account. What the website keeps, and for how long, is in its [privacy notice](https://books.cmdspace.work/privacy).
- No telemetry, no ads, no payment. The plugin reads notes in your vault and, on its first run, the settings file of CMDS Bookshelf if there is one.

## Develop

```bash
npm install
npm test
npm run build
```

The database part is made to share a Supabase project with other services: its tables sit in their own schema, its functions are all named `bookshelf_*`, and nothing is attached to `auth.users`. The website runs against a local stand-in for Supabase that executes the real migration on an in-process Postgres:

```bash
cd web
npm install
curl -s https://books.cmdspace.work/@yohan/shelf.json -o /tmp/shelf.json
node dev/fill.mjs /tmp/shelf-db /tmp/shelf.json
node dev/supabase-local.mjs 54399 /tmp/shelf-db
```

```bash
cd web
cp .env.example .env.local
npm run build
npm start
node dev/check.cjs
```

For the local stand-in set `NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54399` and `NEXT_PUBLIC_LOGIN=google,email` in `.env.local`.

## Licence

Code: [MIT](LICENSE). Book covers and spine photos belong to their publishers. They appear here only in the screenshots; the plugin and the website load them from the bookstore.

By Yohan Koo (CMDSPACE), https://cmdspace.work
