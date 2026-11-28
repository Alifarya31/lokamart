// Product images are stored in Firestore as small JPEG data URLs, because Firebase Storage is not
// available on the free Spark plan. The image is scaled down so the product document stays far below
// Firestore's 1 MB document limit (a 600px JPEG is usually 30–80 KB).
export const MAX_IMAGE_SIZE = 600;

export const compressImage = (file, maxSize = MAX_IMAGE_SIZE, quality = 0.8) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(1, maxSize / Math.max(image.width, image.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(image.width * scale);
      canvas.height = Math.round(image.height * scale);
      const context = canvas.getContext("2d");
      context.fillStyle = "#ffffff"; // transparent PNGs get a white background instead of black
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("This image could not be read. Try a JPG or PNG file."));
    };
    image.src = url;
  });
