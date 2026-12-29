# RestSpur

You blacked out a name before releasing a document. Is it still somewhere else? RestSpur compares the original PDF with everything you are about to release and shows where a removed name, number or date still stands.

![Result for the built-in example](docs/screenshot.png)

German and English. The name means "remaining trace".

## Try it

Download `release/RestSpur.html`, open it in a browser and choose "Load an example" (all names in it are invented). It is one file of about 2.5 MB. Your documents stay on your device: a content security policy blocks every network request.

## What it finds

- Text that is only covered by a box, a picture or a comment shape and can still be copied.
- The removed name on another page, in an attachment, bookmark, comment, form field, link, file name, document property, embedded file, or in an earlier version still stored inside the PDF.
- Other spellings: Testfelds, Mueller for Müller, divided words, phone numbers and dates written differently.

It also lists what it could not read, such as scans, pictures and locked files. It never calls a release approved.

There are many free checkers for text under black boxes in one file. The difference here is the comparison with the original and with the other files. We found no small tool that does this, but our search was not exhaustive.

## Tests

| Command | What it does |
| --- | --- |
| `npm test` | The engine on invented texts: ten nasty cases from a second reviewer, 1,500 random letters with known answers |
| `python test/make.py`, then `npm run test:browser` | Invented PDFs through the built file in Microsoft Edge. Needs PyMuPDF and `playwright-core` |

We also ran 40 random PDF pairs with known answers (674 covered and 641 visible places). The first run showed false alarms and double counts. After the corrections all 40 matched, also with this version. These files are not in the repository. Three real PDFs with one word removed gave no false alarm.

## Limits

- Not used by a public office or law firm yet.
- It does not read text in pictures and scans.
- It does not recognise initials, nicknames, signatures, or people who can be guessed from the context.
- It decides which removed words look like names, mostly by capital letters. Others are listed as "perhaps ordinary words". You can add names yourself.
- Data left in unused parts of a PDF is only found if it belongs to an earlier saved version.
- At most 300 pages per file. PDF and plain text only. Browser tests ran in Microsoft Edge only.

## Made with AI assistance

Code, tests and texts were written with AI assistants.

## License

No license has been chosen yet for this project, so the usual copyright applies. It contains pdf.js by Mozilla under the Apache License 2.0, with one change; see `vendor/`.
