// Checks an uploaded photo and keeps only the parts that make the picture.
//
// The browser already sends small JPEG files (src/admin.js), but a server must not trust that. This
// walks through the file piece by piece and copies the picture data only, so location, camera
// details, comments and anything hidden after the picture never reach the website.

/** Pieces that are needed to draw the picture: tables, frame header, restart interval. */
const KEEP = new Set([0xc0, 0xc1, 0xc2, 0xc4, 0xdb, 0xdd]);
const FRAMES = new Set([0xc0, 0xc1, 0xc2]);

export class BadPhoto extends Error {}

/** Returns { data, width, height }, or throws BadPhoto. */
export function cleanJpeg(input) {
  const bad = () => new BadPhoto("not a usable JPEG");
  if (input.length < 100 || input.readUInt16BE(0) !== 0xffd8) throw bad();
  const parts = [input.subarray(0, 2)];
  let frame = null;
  let scans = 0;
  let at = 2;
  while (at + 4 <= input.length) {
    if (input[at] !== 0xff) throw bad();
    const marker = input[at + 1];
    if (marker === 0xff) { at += 1; continue; } // padding
    if (marker === 0xd9) break; // end of the picture
    const end = at + 2 + input.readUInt16BE(at + 2);
    if (end < at + 4 || end > input.length) throw bad();
    if (FRAMES.has(marker)) {
      if (frame || end < at + 10) throw bad();
      frame = { height: input.readUInt16BE(at + 5), width: input.readUInt16BE(at + 7) };
    }
    if (marker === 0xda) {
      if (!frame) throw bad();
      // The picture data runs until the next real marker (FF00 and FFD0-FFD7 belong to the data)
      let stop = end;
      while (stop + 1 < input.length && !(input[stop] === 0xff && input[stop + 1] !== 0 && !(input[stop + 1] >= 0xd0 && input[stop + 1] <= 0xd7))) stop += 1;
      if (stop + 1 >= input.length) throw bad(); // cut off in the middle
      parts.push(input.subarray(at, stop));
      scans += 1;
      at = stop;
      continue;
    }
    if (KEEP.has(marker)) parts.push(input.subarray(at, end));
    else if (!(marker >= 0xe0 && marker <= 0xef) && marker !== 0xfe) throw bad(); // neither picture nor notes
    at = end;
  }
  if (!frame || !scans || input[at] !== 0xff || input[at + 1] !== 0xd9) throw bad();
  if (frame.width < 200 || frame.height < 150 || frame.width > 1600 || frame.height > 4000) throw bad();
  parts.push(Buffer.from([0xff, 0xd9]));
  return { data: Buffer.concat(parts), ...frame };
}
