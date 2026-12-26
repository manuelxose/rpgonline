import * as THREE from 'three';

let pigment: THREE.DataTexture | undefined;

/** Shared linear channels: pigment flecks, mottling, woven thread, scoring in metal. */
function workshop() {
  if (pigment) return pigment;
  const n = 512;
  const pixels = new Uint8Array(n*n*4);
  let seed = 9842;
  const random = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296);
  const fields = [8, 24, 64].map(size=>{
    const noise = Float32Array.from({ length:size*size },random);
    const at = (x:number,y:number) => noise[(y%size)*size+x%size];
    return (u:number,v:number) => {
      const x=u*size,y=v*size,i=x|0,j=y|0,a=x-i,b=y-j;
      return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;
    };
  });
  for(let y=0;y<n;y++) for(let x=0;x<n;x++){
    const i=4*(y*n+x), u=x/n, v=y/n;
    pixels[i] = random()*255;
    pixels[i+1] = fields[0](u,v)*105+fields[1](u,v)*90+fields[2](u,v)*60;
    const thread = ((x>>2)+(y>>2))%2===0 ? x : y;
    pixels[i+2] = 38+148*Math.sin(Math.PI*(thread%4)/4)+random()*56;
  }
  for(let j=0;j<3800;j++){
    const x=random()*n,y=random()*n,theta=random()*Math.PI,len=1+Math.pow(random(),5)*55;
    for(let i=0;i<len;i++){
      const index=4*((Math.floor(y+i*Math.sin(theta)) & (n-1))*n+(Math.floor(x+i*Math.cos(theta)) & (n-1)));
      pixels[index+3]=255*(1-i/len);
    }
  }
  pigment = new THREE.DataTexture(pixels,n,n);
  pigment.wrapS = pigment.wrapT = THREE.RepeatWrapping;
  pigment.anisotropy=4;
  pigment.generateMipmaps=true;
  pigment.minFilter=THREE.LinearMipmapLinearFilter;
  pigment.magFilter=THREE.LinearFilter;
  pigment.needsUpdate=true;
  return pigment;
}

const recipes: Record<string, number[]> = {
  Burnished: [.44,.56,0,.98], Hide: [.42,.59,.19,.38], Velour: [.37,.44,.74,.05],
  Bisque: [.24,.28,0,.06], Lumen:[.15,.22,0,0],
};

/** Project in bind space. Normal weights follow the unposed mesh, including the moving cape. */
export function paintModel(m: THREE.MeshStandardMaterial) {
  // Hand-forged gear can carry its own material name instead of a workshop preset.
  const recipe = recipes[m.name] ?? (m.metalness > .3 ? recipes['Burnished'] : recipes['Hide']);
  m.onBeforeCompile = shader => {
    shader.uniforms['workshop']={value:workshop()};
    shader.uniforms['recipe']={value:new THREE.Vector4(...recipe)};
    shader.uniforms['tinted']={value:m.emissive.getHex()===0xffffff ? 1 : 0}; // glTF has no glow per vertex: a white one means the colour of the piece
    const varyings = 'varying vec3 bindPoint,bindBlend;\n';
    shader.vertexShader = varyings + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      bindPoint=position*1.35;
      vec3 weights=pow(abs(normal),vec3(4.));
      bindBlend=weights/max(dot(weights,vec3(1.)),.001);
    `);
    shader.fragmentShader = varyings + 'uniform sampler2D workshop; uniform vec4 recipe; uniform float tinted;\n' +
      shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      #ifdef USE_COLOR
      totalEmissiveRadiance*=mix(vec3(1.),vColor.rgb,tinted);
      #endif
      vec4 texel=texture2D(workshop,bindPoint.zy)*bindBlend.x+
                 texture2D(workshop,bindPoint.xz)*bindBlend.y+
                 texture2D(workshop,bindPoint.xy)*bindBlend.z;
      float fleck=dot(texel.rgb-vec3(.5,.5,.56),recipe.rgb);
      float score=texel.a*recipe.w;
      float edge=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
      float zen=dot(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz));
      float wash=mix(.50,1.02,smoothstep(-.85,.85,zen));
      diffuseColor.rgb *= wash*max(.18,1.+fleck)+.26*edge;
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.84,.72,.56),score*.68);
      roughnessFactor=clamp(roughnessFactor+.23*fleck+.28*score,.21,.97);
      // Slope of the filtered grain drives micro-relief, so distant miniatures stay stable.
      vec2 grad=vec2(dFdx(fleck-score),dFdy(fleck-score));
      vec3 slope=normalize(dFdx(vViewPosition))*grad.x+normalize(dFdy(vViewPosition))*grad.y;
      normal=normalize(normal+.43*(slope-normal*dot(slope,normal)));
    `);
  };
  m.customProgramCacheKey=()=> 'workshop-paint';
}
