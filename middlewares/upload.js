const multer = require('multer');
const mongoose = require('mongoose');
const { HttpError } = require('./errors');

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024,
        files: 1,
        fields: 0
    },
    fileFilter(req, file, callback) {
        const allowed = [
            'image/jpeg',
            'image/png',
            'image/webp'
        ];

        if (!allowed.includes(file.mimetype)) {
            return callback(
                new HttpError(400, 'Unsupported image format')
            );
        }

        callback(null, true);
    }
}).single('cover');

function uploadCover(req, res, next) {
    if (!mongoose.isObjectIdOrHexString(req.user?.id)) {
        return next(
            new HttpError(401, 'Authentication required')
        );
    }

    upload(req, res, error => {
        if (error instanceof multer.MulterError) {
            const status = error.code === 'LIMIT_FILE_SIZE'
                ? 413
                : 400;

            return next(new HttpError(status, error.message));
        }

        next(error);
    });
}

module.exports = uploadCover;
