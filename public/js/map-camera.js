export function mapCamera(width,height,x,y) {
  // 跟随人物的默认倍率，同时确保整张地图覆盖当前舞台。
  const scale=Math.max(width<720 ? .6 : .82,width/1672,height/941);
  return {scale,tx:Math.min(0,Math.max(width-1672*scale,-(x*scale-width/2))),ty:Math.min(0,Math.max(height-941*scale,-(y*scale-height/2)))};
}
