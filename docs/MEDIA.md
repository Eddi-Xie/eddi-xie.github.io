# Adding clips and photos

The Creative, Cooking and Sport pages are walls of short looping clips. They show
placeholders until `assets/media.js` lists real files.

1. Put the files in `assets/media/<page>/` (for example `assets/media/sport/`).
2. Clips: muted MP4 (H.264), about 720 px on the long side, 3 to 8 seconds, under about
   1.5 MB each. A poster JPG beside each clip (first frame) keeps the wall from jumping.
   Example: `ffmpeg -i in.mov -t 6 -an -vf "scale=-2:720,fps=30" -c:v libx264 -crf 28 -preset slow -movflags +faststart out.mp4`
   then `ffmpeg -i out.mp4 -frames:v 1 -q:v 4 out.jpg`.
3. Photos: JPG, about 1400 px on the long side, quality around 80.
4. Strip location data from every photo and clip before committing
   (`exiftool -all= -overwrite_original file.jpg`; ffmpeg's re-encode above drops it from clips).
5. Add one line per file to `assets/media.js`, with a `tag` that matches one of the page's
   filter chips: Creative `Film`, `Music`; Cooking `Timelapses`, `Plates`;
   Sport `Muay Thai`, `Snowboarding`, `Volleyball`, `Tennis`.

```js
sport: [
  { src: 'assets/media/sport/pads.mp4', poster: 'assets/media/sport/pads.jpg', tag: 'Muay Thai', caption: 'Pad work' },
],
```
