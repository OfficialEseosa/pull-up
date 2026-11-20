// Shrinks a photo someone picked from their phone or computer before it's sent to the server.
// A phone photo can be 5 MB; a profile picture only ever shows as a small circle,
// so we crop it to a square and scale it to 256 pixels, which is about 20 KB.

const PHOTO_SIZE = 256;

// Takes the File from an <input type="file"> and gives back (as a Promise) the small jpeg
// as a "data URL": the whole picture written out as text, starting with "data:image/jpeg;base64,".
export function shrinkPhoto(file) {
    return new Promise((resolve, reject) => {
        const image = new Image();

        image.onload = () => {
            // a canvas is a blank drawing surface; drawing the photo onto a small one is what resizes it
            const canvas = document.createElement("canvas");
            canvas.width = PHOTO_SIZE;
            canvas.height = PHOTO_SIZE;

            // crop to the biggest square that fits in the middle of the photo, so nobody gets stretched
            const side = Math.min(image.width, image.height);
            const left = (image.width - side) / 2;
            const top = (image.height - side) / 2;
            canvas.getContext("2d").drawImage(image, left, top, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);

            URL.revokeObjectURL(image.src); // frees the memory the full-size photo was using
            resolve(canvas.toDataURL("image/jpeg", 0.85)); // 0.85 is the jpeg quality, out of 1
        };
        // this runs if the file wasn't a picture the browser can read
        image.onerror = () => reject(new Error("That file isn't a photo we can read."));

        // gives the picked file a temporary address so the <img> can load it
        image.src = URL.createObjectURL(file);
    });
}
