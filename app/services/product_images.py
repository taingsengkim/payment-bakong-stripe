from collections.abc import Iterable
from io import BytesIO
from time import time_ns
from uuid import UUID

from fastapi import HTTPException, Request
from PIL import Image, ImageOps, UnidentifiedImageError
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.models.product_images import ProductImage

MAX_BYTES = 5 * 1024 * 1024
MAX_PIXELS = 40_000_000
MAX_SIDE = 1200


async def read_upload(request: Request) -> bytes:
    content = bytearray()
    async for chunk in request.stream():
        content += chunk
        if len(content) > MAX_BYTES:
            raise HTTPException(413, "The image must be 5 MB or smaller.")
    if not content:
        raise HTTPException(400, "Choose an image to upload.")
    return bytes(content)


def to_webp(content: bytes) -> bytes:
    """Decode the upload and re-encode it, which also removes camera metadata."""
    try:
        with Image.open(BytesIO(content), formats=["JPEG", "PNG", "WEBP"]) as image:
            if image.width * image.height > MAX_PIXELS:
                raise HTTPException(413, "The image dimensions are too large.")
            image = ImageOps.exif_transpose(image)
            image = image.convert("RGBA" if image.has_transparency_data else "RGB")
            image.thumbnail((MAX_SIDE, MAX_SIDE))
            output = BytesIO()
            image.save(output, format="WEBP", quality=85)
            return output.getvalue()
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError, Image.DecompressionBombError):
        raise HTTPException(415, "Upload a valid JPG, PNG or WebP image.") from None


def image_url(product_id: UUID, updated_ms: int) -> str:
    # The version changes with each upload, so browsers can cache the image permanently.
    return f"/api/shop/products/{product_id}/image?v={updated_ms}"


async def save_image(session: AsyncSession, product_id: UUID, content: bytes) -> str:
    webp = await run_in_threadpool(to_webp, content)
    updated_ms = time_ns() // 1_000_000
    await session.merge(ProductImage(product_id=product_id, content=webp, updated_ms=updated_ms))
    await session.commit()
    return image_url(product_id, updated_ms)


async def image_urls(session: AsyncSession, product_ids: Iterable[UUID]) -> dict[UUID, str]:
    query = select(ProductImage.product_id, ProductImage.updated_ms).where(
        ProductImage.product_id.in_(list(product_ids))
    )
    return {row.product_id: image_url(row.product_id, row.updated_ms) for row in await session.execute(query)}


async def load_image(session: AsyncSession, product_id: UUID) -> bytes:
    content = await session.scalar(select(ProductImage.content).where(ProductImage.product_id == product_id))
    if content is None:
        raise HTTPException(404, "This product has no image.")
    return content


async def delete_image(session: AsyncSession, product_id: UUID) -> None:
    await session.execute(delete(ProductImage).where(ProductImage.product_id == product_id))
    await session.commit()
