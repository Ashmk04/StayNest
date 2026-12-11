const fs = require("fs");
const path = require("path");
const cloudinary = require("../config/cloudinary");

const FOLDER = "airbnb-homes";

const uploadToCloudinary = (buffer) => {

    return new Promise((resolve, reject) => {

        const stream = cloudinary.uploader.upload_stream(
            {
                folder: FOLDER
            },
            (error, result) => {

                if (error) {
                    reject(error);
                } else {
                    resolve(result);
                }

            }
        );

        stream.end(buffer);
    });
};

// Removes a home image. Handles Cloudinary URLs and older local file paths.
// A failed cleanup is logged and does not fail the user's request.
const removeImage = async (image) => {
    if (!image) return;

    try {
        if (image.startsWith("https://res.cloudinary.com/")) {
            const match = image.match(/\/upload\/(?:v\d+\/)?(airbnb-homes\/[^?#]+)\.\w+$/);

            if (match) {
                await cloudinary.uploader.destroy(match[1]);
            }
        } else if (image.startsWith("/uploads/")) {
            const publicDir = path.join(__dirname, "..", "public");
            const filePath = path.join(publicDir, image);

            if (filePath.startsWith(publicDir + path.sep) && fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
            }
        }
    } catch (error) {
        console.log("could not remove image", image, error.message);
    }
};

module.exports = uploadToCloudinary;
module.exports.removeImage = removeImage;
