const cloudinary = require("../config/cloudinary");

const uploadToCloudinary = (buffer) => {

    return new Promise((resolve, reject) => {

        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "airbnb-homes"
            },
            (error, result) => {

                if (error) {
                    console.log(error);
                } else {
                    resolve(result);
                }

            }
        );

        stream.end(buffer);
    });
};

module.exports = uploadToCloudinary;