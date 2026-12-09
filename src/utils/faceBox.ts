export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface Size {
  width: number;
  height: number;
}

/** 이미지 픽셀 좌표의 box 를, 이미지를 contain 으로 맞춘 view 안의 좌표로 옮긴다(여백 offset 포함). */
export function scaleBox(box: Box, image: Size, view: Size): Box {
  const scale = Math.min(view.width / image.width, view.height / image.height);
  const offsetX = (view.width - image.width * scale) / 2;
  const offsetY = (view.height - image.height * scale) / 2;

  return {
    x: box.x * scale + offsetX,
    y: box.y * scale + offsetY,
    width: box.width * scale,
    height: box.height * scale,
  };
}
