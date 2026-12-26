# Iran Strategic Development

A Persian-language book in progress about reforming Iran's education system, and the website where it is written, checked, searched and published as a PDF.

The author writes on the website. The book, its history and the research archive live in a Postgres database. Every save is kept as a version, and the site typesets the PDF with Typst by itself after a save.

A public front page presents the project. Everything in the browser is available in Persian, the default, in English under `/en` and in Dutch under `/nl`.

## Requirements

Install Bun, Node.js 22 or later, Docker for the local database, and Typst 0.15 or later for the PDF. The research import also uses Pandoc 3.12 or later; `bun run cli tools doctor` checks it.

## Run locally

Copy `.env.example` to `.env`, then run this from the repository root:

```sh
bun install
bun run db:up
bun run db:migrate
bun run dev
```

The site starts without a book. Start a new one in the dashboard, or load an existing one with `bun run cli content import <folder>`. This loads a folder with `book/` (`book.yml` and the chapters), `research/` (`INDEX.md` and the documents), or both. It never replaces a book or research documents that are already in the database unless you add `--yes`; `--dry-run` shows what would change.

The dashboard at `http://localhost:3000/dashboard` needs no login under `bun run dev`. Anyone on the local network can open it too and so read and change the book; `bun run dev --hostname 127.0.0.1` limits it to your own computer. The PDFs are written to a folder in the system's temporary directory; set `BOOK_OUTPUT_DIRECTORY` to choose another one, and `SOURCE_DATE_EPOCH` for a reproducible PDF timestamp.

## Host on Dokploy

The front page is public. The dashboard, the book and the research archive need an account, and nobody can sign up. Every member can edit the book. The image holds no book, no research and no `.env` file: the texts live in the database, and the PDFs in the `book_output` volume, which the site can always rebuild.

1. Point the DNS A record of the host name at the server. Add no AAAA record: Docker often hides the address of IPv6 visitors, and the limits on logins and contact messages then count them all as one visitor. Ports 80 and 443 must reach Dokploy's Traefik.
2. In Dokploy, create a **Compose** service of type **Docker Compose** (not Stack), connect this repository and set **Compose Path** to `./docker-compose.dokploy.yml`. Leave the **Domains** tab empty, because [docker-compose.production.yml](docker-compose.production.yml) holds the routes, and turn **Isolated Deployments** on. The site then shares a network with Traefik alone, and the database is not on it.
3. Fill in the **Environment** tab. A deploy stops with a message when a value is missing.

    | Variable             | Value                                                                  |
    | -------------------- | ---------------------------------------------------------------------- |
    | `BOOK_HOST`          | The public host name without `https://`, such as `book.example.org`    |
    | `BETTER_AUTH_SECRET` | The output of `openssl rand -base64 48`; a new value logs everyone out |
    | `POSTGRES_PASSWORD`  | The output of `openssl rand -hex 24`; the database keeps the first one |

    The contact form needs two more values, both optional: `RESEND_API_KEY`, a sending key from [Resend](https://resend.com/api-keys), and `CONTACT_FROM`, the sender on a domain verified there, such as `Website <contact@example.org>`. Messages go to the address in `src/lib/site/contact.ts`, and a reply goes to the visitor. Without these values the page still works and asks visitors to write to that address themselves.

4. Deploy. The database starts, `migrate` updates its tables, and only then the site starts.
5. Open the terminal of the `web` container and create the first account. It asks for the password, at least 12 characters, without showing it:

    ```sh
    node server/accounts.js add --email author@example.org --name "Author"
    ```

    `list`, `password --email <email>` and `remove --email <email>` work the same way. `password` and `remove` log that person out everywhere.

6. Start a new book in the dashboard, or load an existing book and the research once, from the computer that has the `content` folder. `<server>` is the SSH address of the server and `<app>` the application name Dokploy shows:

    ```sh
    tar --no-mac-metadata --no-xattrs --no-fflags -cf - content | ssh <server> 'docker exec -i "$(docker ps -q --filter label=com.docker.compose.project=<app> --filter label=com.docker.compose.service=web)" tar -xf - -C /tmp'
    ```

    Then, in the terminal of the `web` container:

    ```sh
    node server/content.js import /tmp/content
    rm -r /tmp/content
    ```

    The PDF appears about ten seconds after the dashboard is opened.

A log-in lasts 30 days. After 10 tries in 15 minutes an address has to wait.

**Update:** every merge to `release` goes live by itself. GitHub calls the webhook of the service, so turn on **Auto Deploy** in Dokploy and add the address it shows to the repository, for push events with content type `application/json`. There are no versions, tags or releases. Texts change on the site and need no deploy. The site is briefly offline while its container is replaced, and stays offline when `migrate` fails, so read the deployment log.

**New research** comes from a Google Drive export with `bun run cli corpus import <folder or .zip>`. It needs Pandoc, which the image does not have, so run it from a checkout. The database is not on the internet; reach it through SSH. This prints its address on the server:

```sh
ssh <server> 'docker inspect --format "{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}" "$(docker ps -q --filter label=com.docker.compose.project=<app> --filter label=com.docker.compose.service=database)"'
```

Keep `ssh -N -L 5433:<address>:5432 <server>` running, and give the checkout a `DATABASE_URL` with the hosted password and `127.0.0.1:5433` as host. Start with `--dry-run`.

The import names each document after its file name. A document whose name follows no pattern gets a number; to give it a name of its own, pass `--titles <file>`, a JSON list such as `[{ "title": "Watering guide", "kind": "protocol", "slug": "watering-guide" }]`, where `title` is the start of the file name. Pass the same file every time, or the documents get new names and the old ones count as removed.

**Memory:** the site needs about 200 MB, and up to 1 GB while it typesets the whole book or highlights a search. Typst runs one at a time and gets at most 3 GB (`TYPST_MEMORY_KB` in the `Dockerfile`). A text that needs more is not typeset, while the site keeps running within its limit of 3584 MB. 1 GB is enough for about 1.5 MB of Markdown, so 3 GB leaves room for roughly 4.5 MB; when the book outgrows it, raise `TYPST_MEMORY_KB` and the memory limit of `web` in the compose file by the same amount. A search with more than 5,000 matches is not highlighted.

**Back up the database** on the server, with the application name Dokploy shows in place of `<app>`. It is the only place that holds the book, its history, the research and the accounts.

```sh
database="$(docker ps -q --filter label=com.docker.compose.project=<app> --filter label=com.docker.compose.service=database)"
docker exec "$database" pg_dump --username=postgres --format=custom iran_strategic_development > database.dump
docker exec -i "$database" pg_restore --username=postgres --dbname=iran_strategic_development --clean --if-exists --single-transaction < database.dump
```

The last line restores the backup.

## Layout

- `src/app/` and `src/components/` contain the website, `src/server/book/` the services behind it, and `src/lib/book/` the rules without any input or output.
- `src/server/db/schema.ts` describes the database, and `drizzle/` holds its migrations.
- `src/cli/` contains the administrator's commands: `accounts`, `content import`, `corpus import` and `tools doctor`.
- `typst/` and `fonts/` contain the Persian typesetting.

## Status

The manuscript outline includes planned chapters.

The web app was scaffolded with [Create T3 App](https://github.com/t3-oss/create-t3-app). The PDF and the Persian pages use the [Vazirmatn](https://github.com/rastikerdar/vazirmatn) typeface. The maps on the front page come from [Natural Earth](https://www.naturalearthdata.com/).

## Licence

Proprietary. All rights reserved. No licence is granted; see [LICENSE](LICENSE).
