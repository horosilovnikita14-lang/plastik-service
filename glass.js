(() => {
  const stage = document.querySelector('.unit-stage');
  const T = window.THREE;
  if (!stage || !T) return;
  let renderer;
  try { renderer = new T.WebGLRenderer({canvas:stage.querySelector('canvas'),antialias:true,alpha:true,powerPreference:'low-power'}); }
  catch { return; }
  renderer.setClearColor(0,0);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.VSMShadowMap;
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));
  renderer.toneMapping=T.ACESFilmicToneMapping;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(29,1,.1,80);
  const turntable=new T.Group();
  scene.add(turntable);
  const study=new T.Group();turntable.add(study);
  // Midpoint of the fixed outer frame, not the hinge of the moving leaf.
  study.position.x=-.585;
  turntable.position.x=.105;
  // Convert the original section drawings to the slimmer assembled depth.
  // The free travel of the exploded parts and the spindle length are world-space distances.
  const sectionDepth=.47;
  const w=2.16,h=2.74,glassDepth=.042,cavity=.124,step=glassDepth+cavity;
  // A virtual photo studio, baked to an environment map once. The softboxes reflect in every face.
  const studio=new T.Scene();studio.background=new T.Color(0xb9c7cd);
  function panel(x,y,z,width,height,lum,color) {
    const m=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(lum),side:T.DoubleSide}));
    m.position.set(x,y,z);m.lookAt(0,0,0);studio.add(m);
  }
  panel(-3,2,4,2.4,8,7,0xf5fbff);panel(-.6,2.8,-4,4,1.6,6,0xfff0da);
  panel(3,1,3,1.1,7,.13,0x40525c);panel(1,3,4,.17,6,4,0xffffff);
  panel(0,-3,3,8,3,.32,0x889da4);panel(3,2,-3,.65,6,2.7,0xffffff);
  const generator=new T.PMREMGenerator(renderer);
  let environment=generator.fromScene(studio,.025,.1,30);
  scene.environment=environment.texture;
  // A photographic exterior and studio strips share one reflection probe.
  // Bake locally as well as over HTTP; file:// image textures cannot be uploaded cross-origin.
  function releaseStudio(){
    studio.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});
    generator.dispose();
  }
  const exteriorPhoto=new T.TextureLoader().load(window.windowReflectionSource, texture=>{
    texture.colorSpace=T.SRGBColorSpace;
    for(const z of [-8,8]){
      const wall=new T.Mesh(new T.PlaneGeometry(19,11),new T.MeshBasicMaterial({
        map:texture,color:0xc9d2cf,side:T.DoubleSide}));
      wall.position.set(1,.2,z);wall.lookAt(0,0,0);studio.add(wall);
    }
    const next=generator.fromScene(studio,.012,.1,30);
    scene.environment=next.texture;environment.dispose();environment=next;
    releaseStudio();resume();
  },undefined,releaseStudio);
  const light=new T.DirectionalLight(0xfff7e8,2.6);light.position.set(-4,7,6);scene.add(light);
  light.castShadow=true;light.shadow.mapSize.set(1024,1024);
  Object.assign(light.shadow.camera,{left:-3.5,right:3.5,top:3.5,bottom:-3.5,near:1,far:16});
  light.shadow.bias=-.0002;light.shadow.normalBias=.0025;light.shadow.radius=4;light.shadow.blurSamples=6;light.shadow.camera.updateProjectionMatrix();
  scene.add(new T.HemisphereLight(0xf6fbff,0x8c9492,.65));
  function finish(color,roughness,metalness=0){return new T.MeshStandardMaterial({color,roughness,metalness});}
  const aluminium=finish(0xb8c1be,.24,.89),rubber=finish(0x282e2e,.77,.04);
  const cutMetal=finish(0xd0d5cf,.31,.72);
  // Tileable microsurface maps: grain changes roughness and normal response under moving lights.
  function grain(directional) {
    const n=128, bytes=new Uint8Array(n*n*4);
    let seed=2179;
    const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    for(let y=0;y<n;y++){
      const streak=random();
      for(let x=0;x<n;x++){
        const sample=directional ? .73*streak+.27*random() : random();
        const value=Math.round(150+sample*100),i=4*(y*n+x);
        bytes.set([value,value,value,255],i);
      }
    }
    const map=new T.DataTexture(bytes,n,n);
    map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(directional?2:4,4);
    map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;
    map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());map.needsUpdate=true;
    return map;
  }
  const fine=grain(false),brushed=grain(true);
  function textureFinish(material,map,relief){
    material.roughnessMap=map;material.bumpMap=map;material.bumpScale=relief;
  }
  textureFinish(aluminium,brushed,.00065);textureFinish(cutMetal,brushed,.0005);
  textureFinish(rubber,fine,.0013);
  const edge=new T.MeshPhysicalMaterial({color:0x729e91,metalness:0,roughness:.13,ior:1.52,clearcoat:.22});
  const surface=new T.MeshPhysicalMaterial({color:0xffffff,roughness:.026,metalness:0,ior:1.52,
    transparent:true,depthWrite:false,side:T.FrontSide});
  // A lightly reflective coating modulates the dielectric response. The edge absorbs
  // more light along its longer optical path; the sealed air cavities have no fill mesh.
  surface.onBeforeCompile=shader=>{
    shader.uniforms.exteriorPhoto={value:exteriorPhoto};
    shader.vertexShader='varying vec3 unitPos; varying vec3 unitNormal;\n'+shader.vertexShader;
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',
      '#include <project_vertex>\n unitPos=(modelMatrix*vec4(transformed,1.)).xyz;unitNormal=mat3(modelMatrix)*normal;');
    shader.fragmentShader='uniform sampler2D exteriorPhoto; varying vec3 unitPos; varying vec3 unitNormal;\n'+shader.fragmentShader;
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 incident=normalize(unitPos-cameraPosition), n=normalize(unitNormal);
      vec3 reflection=reflect(incident,n);
      float fresnel=.062+.938*pow(1.-clamp(abs(dot(incident,n)),0.,1.),5.);
      // Account for both faces of one lite without sorting two coincident transparent passes.
      float reflected=2.*fresnel/(1.+fresnel);
      vec3 sky=textureCubeUV(envMap,reflection,.033).rgb;
      // The exterior is reflected in the coating, not printed on the pane.
      // Parallax and angular falloff keep successive reflections slightly displaced.
      vec2 uv=vec2(.5+atan(reflection.x,reflection.z)*.62,.49+reflection.y*.65)+unitPos.xy*.085;
      vec2 mirrored=1.-abs(mod(uv,2.)-1.);
      vec3 landscape=texture2D(exteriorPhoto,mirrored).rgb;
      float luminance=dot(landscape,vec3(.2126,.7152,.0722));
      float facade=smoothstep(-.4,.75,reflection.z)*.85;
      sky=mix(sky,mix(vec3(luminance),landscape,.43)*1.45,facade);
      diffuseColor.a=min(.97,.032+reflected);
      outgoingLight=(reflected*sky+.032*vec3(.21,.32,.29))/diffuseColor.a;
      #include <opaque_fragment>
    `);
  };
  const rect=(l,b,r,t)=>[[l,b],[r,b],[r,t],[l,t]];
  function solid(parent,points,z,depth,materials,bevel=.002) {
    const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
    const geometry=new T.ExtrudeGeometry(shape,{depth:depth*sectionDepth,bevelEnabled:bevel>0,bevelSegments:2,
      steps:1,bevelSize:bevel,bevelThickness:bevel*sectionDepth,curveSegments:1});
    const mesh=new T.Mesh(geometry,materials);
    mesh.position.z=z*sectionDepth;parent.add(mesh);return mesh;
  }
  // The glass, glazing beads, handle and leaf share a real hinge axis.
  const hingeAxis = new T.Group();
  hingeAxis.position.set(-1.28,0,.24*sectionDepth);
  study.add(hingeAxis);
  const sash = new T.Group();
  sash.position.set(1.28,0,-.24*sectionDepth);
  hingeAxis.add(sash);
  const layers=[];
  function layer(index){
    const group=new T.Group();sash.add(group);layers.push({group,index});return group;
  }
  for(const i of [-2,0,2]){
    const g=layer(i);
    solid(g,rect(-w/2,-h/2,w/2,h/2),-glassDepth/2,glassDepth,[surface,edge],.0025);

  }
  // Hollow aluminium spacer section: two skins and two flanges, bedded in a perimeter seal.
  function perimeter(group,inset,wall,z,depth,material){
    const x=w/2-inset,y=h/2-inset;
    for(const bounds of [[-x,y-wall,x,y],[-x,-y,x,-y+wall],[-x,-y+wall,-x+wall,y-wall],[x-wall,-y+wall,x,y-wall]]){
      solid(group,rect(...bounds),z,depth,material,.0007);
    }
  }
  for(const i of [-1,1]){
    const g=layer(i);
    // Secondary edge seal, recessed aluminium and the two thin butyl bonding strips.
    perimeter(g,.012,.022,-cavity/2+.006,cavity-.012,rubber);
    for(const z of [-cavity/2,cavity/2-.006])perimeter(g,.032,.048,z,.006,rubber);
    perimeter(g,.035,.005,-cavity/2,cavity,aluminium);
    perimeter(g,.078,.004,-cavity/2,cavity,cutMetal);
    for(const z of [-cavity/2+.006,cavity/2-.012])perimeter(g,.04,.038,z,.006,aluminium);
    // Stamped perforations on the cavity-facing sides of the spacer, in two rows.
    const marks=[];
    for(const sign of [-1,1])for(const z of [-.023,.023]){
      for(let x=-w/2+.11;x<w/2-.10;x+=.036)marks.push([x,sign*(h/2-.083),z,sign*Math.PI/2,0]);
      for(let y=-h/2+.11;y<h/2-.10;y+=.036)marks.push([sign*(w/2-.083),y,z,0,-sign*Math.PI/2]);
    }
    const holes=new T.InstancedMesh(new T.CircleGeometry(.0045,8),rubber,marks.length);
    const stamp=new T.Object3D();
    marks.forEach(([x,y,z,rx,ry],i)=>{stamp.position.set(x,y,z*sectionDepth);stamp.rotation.set(rx,ry,0);
      stamp.updateMatrix();holes.setMatrixAt(i,stamp.matrix);});
    g.add(holes);
  }
  const ivory = finish(0xc0c4bd,.40,.04);
  const bevelWhite = finish(0xd3d6cd,.33,.03);
  const rebate = finish(0x9ea398,.55,.09);
  const gasket = finish(0x262b29,.86);
  const nickel = finish(0xb7bbb4,.24,.82);
  textureFinish(ivory,fine,.0009);textureFinish(bevelWhite,fine,.0005);
  textureFinish(gasket,fine,.0015);textureFinish(rebate,fine,.0006);
  textureFinish(nickel,brushed,.0006);
  // Four mitred extrusions per contour; the concentric steps form the rebate,
  // welded PVC face, glazing bead and compressed EPDM lip.
  function moulding(parent,x,y,a,b,width,z,depth,mat,bevel=.003) {
    const outer=rect(x-a,y-b,x+a,y+b);
    const inner=rect(x-a+width,y-b+width,x+a-width,y+b-width);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      solid(parent,[outer[i],outer[j],inner[j],inner[i]],z,depth,mat,bevel);
    }
  }
  function block(parent,x,y,z,width,height,depth,mat) {
    const mesh=new T.Mesh(new T.BoxGeometry(width,height,depth*sectionDepth),mat);
    mesh.position.set(x,y,z*sectionDepth);parent.add(mesh);return mesh;
  }
  function barrel(parent,x,y,z,r,length,mat) {
    const mesh=new T.Mesh(new T.CylinderGeometry(r,r,length,28),mat);
    mesh.position.set(x,y,z*sectionDepth);parent.add(mesh);return mesh;
  }
  const rightCenter=1.902;
  // Common outer frame, rebated reveal, centre mullion and fixed sidelight.
  moulding(study,.585,0,2.035,1.66,.142,-.34,.33,ivory);
  moulding(study,.585,0,2.013,1.638,.118,-.012,.045,bevelWhite);
  moulding(study,.585,0,1.906,1.53,.036,-.12,.06,gasket);
  block(study,1.267,0,-.16,.128,3.09,.34,ivory);
  block(study,1.267,0,.022,.097,3.08,.032,bevelWhite);
  for(const z of [-.175,-.065,.045]){
    const pane=new T.Mesh(new T.BoxGeometry(1.158,3.058,.025*sectionDepth),[edge,edge,edge,edge,surface,surface]);
    pane.position.set(rightCenter,0,z*sectionDepth);study.add(pane);
  }
  moulding(study,rightCenter,0,.612,1.548,.067,.048,.038,ivory);
  moulding(study,rightCenter,0,.548,1.485,.023,.075,.016,gasket);
  const bead=new T.Group(), seal=new T.Group();sash.add(bead,seal);
  moulding(study,rightCenter,0,.603,1.534,.057,-.22,.034,ivory);
  moulding(study,rightCenter,0,.549,1.483,.023,-.198,.016,gasket);
  // Sash sections, shadow lines, and the snap-in bead seated against the front lite.
  moulding(sash,0,0,1.292,1.525,.179,-.222,.404,ivory);
  moulding(sash,0,0,1.301,1.534,.022,-.175,.028,gasket);
  moulding(sash,0,0,1.281,1.515,.151,.184,.042,bevelWhite);
  moulding(sash,0,0,1.131,1.365,.037,.182,.039,rebate);
  moulding(bead,0,0,1.119,1.357,.073,.193,.038,ivory);
  moulding(seal,0,0,1.054,1.296,.02,.194,.026,gasket);
  moulding(sash,0,0,1.111,1.35,.065,-.208,.025,gasket);
  // Three hinge knuckles with separate fixed and moving mounting leaves.
  for(const y of [-1.12,1.12]){
    block(study,-1.34,y,.16,.13,.235,.092,ivory);
    block(sash,-1.237,y,.196,.11,.203,.07,ivory);
    barrel(study,-1.28,y-.071,.24,.038,.086,nickel);
    barrel(sash,-1.28,y,.24,.04,.05,ivory);
    barrel(study,-1.28,y+.073,.24,.038,.087,nickel);
  }
  // Rounded escutcheon and a single bent metal lever on its spindle.
  const plate=new T.Shape();
  plate.moveTo(-.035,-.074);plate.quadraticCurveTo(-.035,-.093,0,-.093);
  plate.quadraticCurveTo(.035,-.093,.035,-.074);plate.lineTo(.035,.074);
  plate.quadraticCurveTo(.035,.093,0,.093);plate.quadraticCurveTo(-.035,.093,-.035,.074);plate.closePath();
  const escutcheon=new T.Mesh(new T.ExtrudeGeometry(plate,{depth:.021,bevelThickness:.004,bevelSize:.004,bevelSegments:3}),nickel);
  const handleSeat=.232*sectionDepth;
  escutcheon.position.set(1.197,0,handleSeat);sash.add(escutcheon);
  const lever=new T.Group();lever.position.set(1.197,.016,handleSeat+.023);sash.add(lever);
  const curve=new T.CatmullRomCurve3([[0,0,0],[0,0,.075],[-.002,-.018,.123],[-.005,-.083,.144],[-.009,-.205,.151]].map(v=>new T.Vector3(...v)));
  lever.add(new T.Mesh(new T.TubeGeometry(curve,24,.023,16,false),nickel));
  const tip=new T.Mesh(new T.SphereGeometry(.023,16,10),nickel);tip.position.copy(curve.getPoint(1));lever.add(tip);
  for(const y of [-.068,.068]){
    const screw=new T.Mesh(new T.CylinderGeometry(.008,.008,.003,12),cutMetal);
    screw.rotation.x=Math.PI/2;screw.position.set(1.197,y,handleSeat+.028);sash.add(screw);
  }
  // Espagnolette faceplate runs along the exposed locking edge of the opening sash.
  block(sash,1.295,0,.005,.009,2.77,.075,nickel);
  for(const y of [-.97,.94]){
    const cam=barrel(sash,1.307,y,.005,.026,.027,cutMetal);
    cam.rotation.z=Math.PI/2;
    block(study,1.197,y,-.066,.029,.122,.083,nickel);
    block(study,1.184,y,-.055,.009,.071,.036,gasket);
  }
  study.traverse(object=>{
    if(object.isMesh && object.renderOrder===0 && !Array.isArray(object.material)){
      object.castShadow=true;object.receiveShadow=true;
    }
  });
  // Soft contact shadow on the studio floor with a transparent perimeter.
  const sheet=document.createElement('canvas');sheet.width=sheet.height=128;
  const brush=sheet.getContext('2d'),gradient=brush.createRadialGradient(64,64,0,64,64,64);
  gradient.addColorStop(0,'rgba(39,66,69,.38)');gradient.addColorStop(.5,'rgba(39,66,69,.16)');gradient.addColorStop(1,'rgba(39,66,69,0)');
  brush.fillStyle=gradient;brush.fillRect(0,0,128,128);
  const shadow=new T.Mesh(new T.PlaneGeometry(5.2,2.25),new T.MeshBasicMaterial({map:new T.CanvasTexture(sheet),transparent:true,depthWrite:false}));
  shadow.rotation.x=-Math.PI/2;shadow.position.y=-1.73;scene.add(shadow);
  const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
  function between(t,a,b,c,d){return smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)));}
  const floor = new T.Mesh(new T.PlaneGeometry(34,34),
    new T.ShadowMaterial({opacity:.16,depthWrite:false}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-1.735;floor.receiveShadow=true;scene.add(floor);
  const target=new T.Vector3();
  // A continuous product shot: unlock, separate the retaining bead and seals, orbit the
  // intact lites, track along the spacer edge, then reverse the assembly on the same axis.
  function pose(seconds){
    const t=Math.min(seconds,19);
    const spin=Math.max(0,seconds-19);
    // Ease into a one-minute revolution after returning to the opening pose.
    turntable.rotation.y=(spin-1.6*(1-Math.exp(-spin/1.6)))*Math.PI/30;
    const opening=between(t,.1,1.5,2.1,3.2);
    const lift=between(t,2.9,5.6,13.8,16.3);
    const glassTravel=between(t,4.0,7.4,11.9,14.4);
    const orbit=between(t,3.7,8.2,12.9,17.4);
    const flyby=between(t,7.8,10.6,11.3,14.0);
    hingeAxis.rotation.y=-.63*opening;
    lever.rotation.z=-1.57*between(t,0,.48,2.95,3.48);
    study.rotation.set(0,-.16,.008);

    // The gasket clears the pocket before the glass moves; the rear lite always
    // stays behind the front one. Retaining rails return last on reassembly.
    bead.position.z=3.48*lift;
    seal.position.z=3.17*lift;
    for(const {group,index} of layers){
      group.position.z=index*step*sectionDepth/2+glassTravel*(1.46+index*.47);
    }
    const angle=.29+1.00*orbit-.20*flyby+.15*opening;
    const tall=Math.max(1,1.12/camera.aspect);
    const radius=(8.85+1.65*lift+.65*orbit-3.30*flyby)*tall;
    target.set(.08-.58*lift-.20*flyby,.05+.27*flyby,.08+1.47*lift+.22*flyby);
    camera.position.set(target.x+Math.sin(angle)*radius,
      target.y+.58+1.25*orbit+.78*flyby,target.z+Math.cos(angle)*radius);
    camera.lookAt(target);
    renderer.render(scene,camera);stage.classList.add('is-rendered');
  }
  let frame=0,elapsed=0,last=null,visible=false;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function loop(now){
    frame=0;if(!visible||document.hidden)return;
    if(last!==null)elapsed+=(now-last)/1000;
    last=now;pose(reduced.matches?0:elapsed);
    if(!reduced.matches)frame=requestAnimationFrame(loop);
  }
  function resume(){cancelAnimationFrame(frame);last=null;if(visible&&!document.hidden)frame=requestAnimationFrame(loop);}
  new ResizeObserver(()=>{
    const {width,height}=stage.getBoundingClientRect();if(!width||!height)return;
    renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();resume();
  }).observe(stage);
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;resume();}).observe(stage);
  reduced.addEventListener('change',resume);document.addEventListener('visibilitychange',resume);
  renderer.domElement.addEventListener('webglcontextlost',()=>{cancelAnimationFrame(frame);stage.classList.remove('is-rendered');});
})();
