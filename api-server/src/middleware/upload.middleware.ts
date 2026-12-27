import multer from "multer";
import type { RequestHandler } from "express";

const allowedTypes = [
  "application/pdf",
  "image/jpeg",
  "image/png",
];

const upload = multer({
  storage: multer.memoryStorage(),

  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
    fields: 0,
  },

  fileFilter: (_req, file, callback) => {
    callback(null, allowedTypes.includes(file.mimetype));
  },
}).single("document");

export const uploadDocument: RequestHandler = (
  req,
  res,
  next,
) => {
  upload(req, res, (error) => {
    if (error || !req.file) {
      const tooLarge =
        error instanceof multer.MulterError &&
        error.code === "LIMIT_FILE_SIZE";

      res.status(tooLarge ? 413 : 400).json({
        success: false,
        error: {
          code: tooLarge ? "FILE_TOO_LARGE" : "INVALID_FILE",
          message: "Upload a PDF, JPEG or PNG up to 10 MB",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    const buffer = req.file.buffer;

    const signature = buffer
      .subarray(0, 8)
      .toString("hex");

    const valid =
      (req.file.mimetype === "application/pdf" &&
        signature.startsWith("255044462d")) ||

      (req.file.mimetype === "image/jpeg" &&
        signature.startsWith("ffd8ff")) ||

      (req.file.mimetype === "image/png" &&
        signature === "89504e470d0a1a0a");

    if (!valid) {
      res.status(400).json({
        success: false,
        error: {
          code: "INVALID_FILE_SIGNATURE",
          message: "File content does not match its type",
        },
        requestId: res.locals.requestId,
      });

      return;
    }

    next();
  });
};