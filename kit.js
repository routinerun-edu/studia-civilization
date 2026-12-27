// 이어 붙이는 성벽. 성문과 망루는 그림 파일을 씁니다.
const KIT = (() => {
  let c, tw, ox, oy;
  const TH = () => tw * .56, mix = shadeHex;
  const A = (u, v, z = 0) => [ox + (u - v) * tw / 2, oy + (u + v) * TH() / 2 - z * tw * .62];
  const P = (pts, fill) => poly(c, pts, fill);
  function box(u,v,w,d,h,col,z=0,top){P([A(u,v+d,z),A(u+w,v+d,z),A(u+w,v+d,z+h),A(u,v+d,z+h)],col);P([A(u+w,v,z),A(u+w,v+d,z),A(u+w,v+d,z+h),A(u+w,v,z+h)],mix(col,.78));P([A(u,v,z+h),A(u+w,v,z+h),A(u+w,v+d,z+h),A(u,v+d,z+h)],top||mix(col,1.1))}
  const B = {
    wall(u,v,len,dir,col='#d9cfbd'){const w=dir?.5:len,d=dir?len:.5;box(u,v,w,d,.75,col);for(let i=0;i<len;i+=.5){dir?box(u+.32,v+i,.18,.26,.2,col,.75):box(u+i,v+.32,.26,.18,.2,col,.75)}},
  };
  // 그릴 곳과 한 칸 크기를 정한 뒤 씁니다.
  return { on(ctx, size, x, y) { c = ctx; tw = size; ox = x; oy = y; return B; } };
})();
