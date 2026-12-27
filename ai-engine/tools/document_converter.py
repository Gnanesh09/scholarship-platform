import base64
from io import BytesIO

import pymupdf

from PIL import Image, ImageOps


MAX_PAGES = 5
MAX_PIXELS = 20_000_000
MAX_IMAGE_SIZE = 1600


def encode_image(image: Image.Image) -> str:

    image.thumbnail(
        (MAX_IMAGE_SIZE, MAX_IMAGE_SIZE)
    )

    image = image.convert("RGB")

    output = BytesIO()

    image.save(
        output,
        format="JPEG",
        quality=85,
        optimize=True,
    )

    return base64.b64encode(
        output.getvalue()
    ).decode("ascii")


def convert_document(content: bytes, mime_type: str):

    images = []

    if mime_type == "application/pdf":

        with pymupdf.open(
            stream=content,
            filetype="pdf",
        ) as document:

            if not document.is_pdf or document.needs_pass:
                raise ValueError("Unsupported PDF")

            if not 1 <= len(document) <= MAX_PAGES:
                raise ValueError("PDF must contain 1-5 pages")

            for page in document:

                rect = page.rect

                scale = min(
                    MAX_IMAGE_SIZE / max(rect.width, rect.height),
                    2.5,
                )

                pixmap = page.get_pixmap(
                    matrix=pymupdf.Matrix(scale, scale),
                    colorspace=pymupdf.csRGB,
                    alpha=False,
                )

                image = Image.frombytes(
                    "RGB",
                    (pixmap.width, pixmap.height),
                    pixmap.samples,
                )

                images.append(encode_image(image))

                image.close()

    elif mime_type in ("image/png", "image/jpeg"):

        with Image.open(BytesIO(content)) as image:

            if image.format not in ("PNG", "JPEG"):
                raise ValueError("Invalid image")

            if image.width * image.height > MAX_PIXELS:
                raise ValueError("Image resolution too large")

            image = ImageOps.exif_transpose(image)

            images.append(encode_image(image))

    else:
        raise ValueError("Unsupported document type")

    return images