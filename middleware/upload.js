const multer = require("multer");
const path = require("path");

const storage = multer.memoryStorage();

const IMAGE_TYPE_MESSAGE = "Only JPG, JPEG, PNG and WEBP images are allowed";

const fileFilter = (req, file, cb) => {

    const allowedExtensions = [
        ".jpg",
        ".jpeg",
        ".png",
        ".webp"
    ];

    const allowedMimeTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    const extension = path
        .extname(file.originalname)
        .toLowerCase();

    if (
        allowedExtensions.includes(extension) &&
        allowedMimeTypes.includes(file.mimetype)
    ) {
        cb(null, true);
    } else {
        req.uploadError = IMAGE_TYPE_MESSAGE;
        cb(null, false);
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 2 * 1024 * 1024
    }
});

// Turns multer errors into req.uploadError so the form can show them.
const uploadImage = (req, res, next) => {
    upload.single("image")(req, res, (error) => {
        if (error instanceof multer.MulterError) {
            req.uploadError = error.code === "LIMIT_FILE_SIZE"
                ? "Image must be 2 MB or smaller"
                : "Image upload failed. Please choose a single image";
            return next();
        }

        next(error);
    });
};

module.exports = uploadImage;
