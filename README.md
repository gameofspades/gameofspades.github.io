# Game of Spades website

- Live site: https://gameofspades.github.io/

## Write a new article

1. **[Click here to open a new article](https://github.com/gameofspades/gameofspades.github.io/new/main?filename=_posts/2027-01-01-my-article-name.md&value=---%0Atitle%3A%20%22Write%20your%20article%20title%20here%22%0Adescription%3A%20%22One%20or%20two%20sentences%20about%20the%20article.%22%0Aimage%3A%20%22%22%0A---%0A%0AWrite%20your%20first%20paragraph%20here.%0A%0A%23%23%20First%20heading%0A%0AWrite%20your%20text%20here.%20Leave%20one%20empty%20line%20between%20paragraphs.%0A%0A-%20First%20point%0A-%20Second%20point%0A%0A%23%23%20Second%20heading%0A%0AUse%20%2A%2Atwo%20stars%2A%2A%20for%20bold%20words.%20A%20link%20looks%20like%20this%3A%20%5Bplay%20Spades%5D%28/%29%0A)**. You must be signed in to GitHub.
2. Change the file name at the top. Keep this pattern: `2027-01-01-my-article-name.md`
   (year-month-day, then the name, with small letters and dashes and no spaces).
3. Change the title and description. Keep the quote marks around them.
4. Write your article below the second `---` line.
5. Click **Commit changes**.

After about one minute the article is on the Blog page, the home page and the sitemap.

If your title contains a quote mark ("), use a single one (') instead.

## Add a new page

1. **[Click here to open a new page](https://github.com/gameofspades/gameofspades.github.io/new/main?filename=_new_pages/my-page-name.md&value=---%0Atitle%3A%20%22Write%20your%20page%20title%20here%22%0Amenu_name%3A%20%22Short%20name%22%0Adescription%3A%20%22One%20or%20two%20sentences%20about%20the%20page.%22%0Ashow_in_menu%3A%20true%0A---%0A%0AWrite%20your%20first%20paragraph%20here.%0A%0A%23%23%20First%20heading%0A%0AWrite%20your%20text%20here.%20Leave%20one%20empty%20line%20between%20paragraphs.%0A)**.
2. Change the file name. Example: `faq.md` becomes `/faq/`. Use small letters and dashes, no spaces.
3. Change the title, the short menu name and the description. Keep the quote marks.
4. `show_in_menu: true` puts the page in the top menu. Write `false` to show it only at the bottom of the site.
5. Write your text below the second `---` line and click **Commit changes**.

## Add a picture

1. Open the `assets/images` folder and click **Add file > Upload files**.
2. In your article write: `![Describe the picture](/assets/images/my-picture.png)`
3. To show it at the top of the article and when shared, write in the top part: `image: "/assets/images/my-picture.png"`

## Change the meta title or description of a page

Open the file, click the pencil icon and change `seo_title` (title in Google) or `description` (text in Google) at the top. Keep the quote marks. Use a different title and description on every page.

## Edit or delete an article

Open the `_posts` folder, click the article, then use the pencil icon to edit it or the three-dot menu to delete it.

## Show your email on the Contact page

Open `_config.yml` and write your email between the quotes in `contact_email: ""`.

## Before you add ads or analytics

Update `privacy-policy.md` first. It currently says the site has no ads and no analytics.

## What each file does

| File or folder | What it is |
|---|---|
| `index.html` | Home page text |
| `_includes/game.html` | The game table and the options |
| `assets/js/spades-engine.js` | Spades rules and computer players |
| `assets/js/spades-ui.js` | Drawing, buttons and saving |
| `assets/js/score-keeper.js` | The score calculator |
| `assets/game/` | Cards, table and player pictures |
| `assets/css/game.css` | The look of the game table |
| `assets/css/site.css` | The look of the website |
| `assets/downloads/` | The printable score sheet |
| `assets/img/guide/` | Pictures used in the pages and articles |
| `_posts` | Your articles |
| `_config.yml` | Site name, address and email |
