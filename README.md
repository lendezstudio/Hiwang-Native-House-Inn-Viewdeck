# Hiwang Native House Inn and Viewdeck: website

Plain HTML, CSS and JavaScript. There's no build step, so any static host works.

## Pages
`index.html` Home · `stay.html` · `tours.html` · `transfers.html` · `explore.html` · `story.html` · `book.html` Request to Book

## Common edits
- **WhatsApp number, email, nightly rate:** `js/config.js`. Every button and the booking form read from here.
- **Text:** edit the page's HTML directly. The header and footer are repeated on each page, so change all seven files.
- **Colours and fonts:** the top of `css/site.css`.

## Still to fill in (waiting on the client)
- **Route 2 (Hapao):** activities. In `tours.html` (#route-2) and `index.html`.
- **Route 3:** name, stops and activities. Search for "Route 3" in `tours.html`, `index.html` and `book.html`.
- **Awards:** `story.html` and the Recognition strip in `index.html`. Only the DOT accreditation is listed so far.
- **"On screen" film and TV list:** `story.html` has a ready section commented out. Fill in the titles and remove the comment marks.

## Adding a video
1. Put a 6 to 12 second MP4 (H.264, no audio, under 4 MB) in `assets/video/`.
2. On the hero, add it to the media box, for example `<div class="hero-media" data-video="assets/video/sunrise.mp4">`.

The photo stays as the poster. Phones, slow connections, data saver and reduced-motion settings keep the photo.

## Booking form
`js/booking.js` reads the form, checks it, and opens WhatsApp or email with the message already written.

Nothing is stored online, and nothing is confirmed automatically. To connect a real calendar later, replace `adapter.checkAvailability()` in that file.

The site never shows payment account numbers. Keep it that way.

## Images
- **Originals:** `assets/original/`. Never edit these.
- **Finished files:** `assets/images/`, as WebP plus a JPG fallback at several widths.
- **Re-exporting:** run `python tools/process_images.py`. It needs Pillow, NumPy and OpenCV. The crops in that file remove the social media captions and logo stamps.
