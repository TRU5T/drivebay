# Drivebay

A web file manager for your Unraid shares, in one container.

Browse in a list or thumbnail grid, search, upload (files, folders, drag and drop), download (folders as a zip), copy, move, rename, preview images, video, audio and PDFs, and edit text files. Deleted files go to a trash you can restore from.

## Install on Unraid

Every push to `main` publishes the image to `ghcr.io/tru5t/drivebay:latest` through GitHub Actions. The template is [`unraid/drivebay.xml`](unraid/drivebay.xml).

1. In the Unraid terminal, fetch the template into your user templates:

   ```bash
   wget -O /boot/config/plugins/dockerMan/templates-user/my-Drivebay.xml https://raw.githubusercontent.com/TRU5T/drivebay/main/unraid/drivebay.xml
   ```

2. Go to **Docker > Add Container** and pick **Drivebay** from the Template dropdown.
3. Set a password and apply.
4. Open `http://<your-server>:8088`.

To update, use Unraid's normal **Check for Updates** on the Docker page.

With Docker Compose instead: put `PASSWORD=...` in a `.env` file next to `docker-compose.yml` and run `docker compose up -d`.

## Settings

| Variable | Default | Purpose |
| --- | --- | --- |
| `PASSWORD` | generated | Sign-in password. If empty, one is generated and printed once in the log. Changing it signs everyone out. |
| `READ_ONLY` | `false` | Blocks every change to your files. |
| `PUID` / `PGID` | `99` / `100` | User and group that Drivebay acts as. |
| `UMASK` | `022` | Mask for new files. The Unraid template uses `000`. |

| Path | Purpose |
| --- | --- |
| `/data` | Each folder in here appears as a share. Map `/mnt/user`, or map single shares such as `/mnt/user/Media` to `/data/Media`. |
| `/config` | Sign-in key, sidebar section names and cached thumbnails. |

## Sidebar sections

Shares that sit on the same storage are grouped, with one free-space bar per group. Groups start out as "Storage 1", "Storage 2" and so on; use the pencil to give each one its own name, such as Array or Cache.

## Good to know

- **Don't map `/mnt/user` and `/mnt/disk*` together.** Copying between a user share and a disk share on Unraid can destroy the file.
- **Trash uses space.** Each share keeps its own in a `.drivebay-trash` folder. Nothing is removed until you delete it from the Trash page.
- **Keep it on your LAN or VPN.** There is one shared password, and traffic is plain HTTP unless you put an HTTPS reverse proxy in front.
- Video plays only if the browser supports the format. Nothing is transcoded.

## Development

`npm test` runs the API tests (Node 22 or later) against a temporary folder.

## Licence

[MIT](LICENSE)
