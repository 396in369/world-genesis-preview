'use strict';
// Local scenery only. Nothing here registers a collider, light, audio node or pick target.
function buildGenesis({ scene, decorObjects, glowMap, gold, water, shadow }) {
  const V = THREE.Vector3;
  const tau = Math.PI * 2;
  const polar = (a, r, y) => new V(Math.cos(a) * r, y, Math.sin(a) * r);
  let seed = 369;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  // Accumulate tapered tubes in world space, then submit one indexed mesh per finish.
  function braid(material, name) {
    const positions = [], indices = [], normals = [];
    return {
      strand(path, radius, steps = 20, sides = 6) {
        const curve = new THREE.CatmullRomCurve3(path);
        const frames = curve.computeFrenetFrames(steps, false);
        const start = positions.length / 3;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps, point = curve.getPointAt(t);
          const r = typeof radius === 'function' ? radius(t) : radius;
          for (let j = 0; j < sides; j++) {
            const a = tau * j / sides;
            const n = frames.normals[i].clone().multiplyScalar(Math.cos(a))
              .addScaledVector(frames.binormals[i], Math.sin(a));
            normals.push(n.x, n.y, n.z);
            positions.push(point.x + r*n.x, point.y + r*n.y, point.z + r*n.z);
            if (!i) continue;
            const u = start + (i - 1) * sides, b = u + j, c = u + (j + 1) % sides;
            indices.push(b, c, b+sides, c, c+sides, b+sides);
          }
        }
      },
      finish() {
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
        geometry.setIndex(indices);
        const mesh = new THREE.Mesh(geometry, material);
        mesh.name = name;
        scene.add(mesh);
        return mesh;
      }
    };
  }

  // Folded, two-sided leaf with a pale tip. Colour variation is baked once per instance.
  const leaf = new THREE.BufferGeometry();
  leaf.setAttribute('position', new THREE.Float32BufferAttribute([
    0,0,-1, -0.48,0,0, 0,0.22,0, 0.48,0,0, 0,0.08,1
  ], 3));
  leaf.setAttribute('color', new THREE.Float32BufferAttribute([
    0.38,0.52,0.6, 0.65,0.78,0.82, 1,1,1, 0.8,0.88,0.78, 1.4,1.3,1.08
  ], 3));
  leaf.setIndex([0,1,2, 0,2,3, 1,4,2, 2,4,3]);
  const leafMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  function foliage(name) {
    const matrices = [], colors = [];
    const stamp = new THREE.Object3D();
    return {
      add(p, size, color, yaw, slope, width = 1) {
        stamp.position.copy(p);
        stamp.scale.set(size * width, size, size);
        stamp.rotation.set(slope, yaw, (random() - 0.5) * 1.2, 'YXZ');
        stamp.updateMatrix();
        matrices.push(stamp.matrix.clone());
        colors.push(new THREE.Color(color));
      },
      finish() {
        const mesh = new THREE.InstancedMesh(leaf, leafMat, matrices.length);
        mesh.name = name;
        matrices.forEach((m, i) => {
          mesh.setMatrixAt(i, m);
          mesh.setColorAt(i, colors[i]);
        });
        scene.add(mesh);
        return mesh;
      }
    };
  }

  const porcelain = new THREE.MeshStandardMaterial({
    color: 0xf8fffc, emissive: 0xa1c7cc, emissiveIntensity: 0.22,
    roughness: 0.28, metalness: 0.12, envMapIntensity: 0.68
  });
  const pearl = new THREE.MeshBasicMaterial({ color: 0xffedb5, toneMapped: false });
  const vein = new THREE.MeshBasicMaterial({ color: 0x97fff2, toneMapped: false });
  const motes = [];
  function pendants(leaves, p, length, tint) {
    const count = Math.ceil(length * 5.5);
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const q = p.clone().add(new V(Math.sin(i*2.3)*0.06 + 0.15*t*t, -length*t, Math.cos(i)*0.1));
      leaves.add(q, (0.23 - 0.11*t) * (1 + random()*0.5), t > 0.84 ? 0xffdda1 : tint,
        i*2.4, 0.84 + random()*0.53);
    }
    motes.push(p.x + 0.15, p.y - length - 0.1, p.z);
  }

  // The roots converge ABOVE the rotating sculpture (top 5.55 m). The neck of the
  // trunk fits through the 3.16 m oculus. The crown only spreads above the dome.
  function lifeTree() {
    const limbs = braid(porcelain, 'Genesis · living porcelain');
    const sap = braid(vein, 'Genesis · sap');
    const filigree = braid(gold, 'Genesis · heartwood');
    const leaves = foliage('Genesis · crown');
    // Keep a complete silhouette on LOW by taking alternate leaves from each spray.
    const infill = foliage('Genesis · crown infill');
    const tassels = foliage('Genesis · flowering tips');
    for (let i = 0; i < 9; i++) {
      const a = i * tau / 9;
      const path = [], light = [];
      for (let j = 0; j <= 12; j++) {
        const t = j / 12, y = 6.05 + t * 14.5;
        const r = 0.36 + 1.85 * Math.sin(Math.PI*t) ** 2 + 0.45*t;
        const theta = a + 3.8*t;
        path.push(polar(theta, r, y));
        light.push(polar(theta, r + 0.035 + 0.49 * Math.sin(t*Math.PI), y));
      }
      limbs.strand(path, t => 0.025 + 0.51*Math.sin(t*Math.PI) + 0.18*t, 24, 8);
      (i%3 ? filigree : sap).strand(light, 0.044, 22, 5);
    }
    // Branches fork into staggered fans, with negative space under each tier.
    for (let i = 0; i < 15; i++) {
      const a = i * 2.39996, tier = Math.floor(i / 5);
      const y = 22.5 + tier*3.85 + random()*2.7;
      const reach = 13.4 - tier*3.7 + random()*2.2;
      const elbow = polar(a-0.21, reach*0.53, y-1.9);
      const main = [polar(a-0.85,1.55,15.4), polar(a-0.52,2.5,18.9+tier*1.2),
        elbow, polar(a,reach*0.78,y-1.25), polar(a+0.1,reach,y)];
      limbs.strand(main, t => 0.74 * (1-t) ** 1.25 + 0.035, 16, 7);
      filigree.strand(main.map((p,k) => p.clone().add(new V(0,-0.52*(1-k/4),0))), 0.065, 12, 5);
      for (let j = -1; j <= 1; j++) {
        const b = a + j*0.28 + 0.08;
        const tip = polar(b, reach * (j ? 0.84 : 1), y + random()*1.65);
        limbs.strand([elbow, polar(b-0.08,reach*0.7,y-0.8), tip], t => 0.21*(1-t)+0.018, 7, 5);
        const warm = (i + j + 2) % 7 === 0;
        const palette = warm ? [0xb86163,0xf59c87,0xffceb1,0xffedbd] :
          [0x075259,0x09877b,0x48c599,0xbceca6];
        for (let k = 0; k < 76; k++) {
          const theta = random()*tau, d = Math.sqrt(random());
          const lift = (random()-0.35)*2.8 * Math.sqrt(1-d*d) - 0.6*d;
          const p = tip.clone().add(new V(3.45*d*Math.cos(theta), lift, 3.12*d*Math.sin(theta)));
          const color = palette[THREE.MathUtils.clamp(Math.floor(lift*1.3+1.8+random()), 0, 3)];
          (k%2 ? leaves : infill).add(p, 0.62+random()*1.04, color, 1.57-theta, random()-0.85+0.68*d, 1.32);
        }
        for (let k = 0; k < 3; k++) {
          const p = tip.clone().add(polar(b+random()*2-1, 2.55*random(), -0.24));
          pendants(tassels, p, 1+random()*3.65, warm ? 0xffaf90 : 0x8ae4bd);
        }
      }
    }
    limbs.finish();
    decorObjects.push(filigree.finish(), infill.finish());
    sap.finish();
    leaves.finish();
    decorObjects.push(tassels.finish());
    const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.44), pearl);
    heart.position.y = 6.61;
    heart.scale.y = 1.8;
    scene.add(heart);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: glowMap, color: 0xffcf75, blending: THREE.AdditiveBlending, depthWrite: false
    }));
    halo.position.copy(heart.position);
    halo.scale.set(4,4,1);
    scene.add(halo);
  }

  function gate() {
    const ribs = braid(porcelain, 'Genesis · gate');
    const edges = braid(gold, 'Genesis · brass seams');
    const luminous = braid(pearl, 'Genesis · skylight');
    const fronds = foliage('Genesis · hanging gardens');
    const panes = [], faces = [];
    const panel = (curveA, curveB) => {
      const a = new THREE.CatmullRomCurve3(curveA);
      const b = new THREE.CatmullRomCurve3(curveB);
      for (let i = 0; i <= 24; i++) {
        const k = panes.length / 3;
        for (const c of [a,b]) panes.push(...c.getPointAt(i/24).toArray());
        if (i) faces.push(k-2,k-1,k, k,k-1,k+1);
      }
    };
    for (const s of [-1,1]) {
      // The two fans share the existing jambs. Scalloped panels turn up at the corners.
      let last;
      for (let j = 0; j <= 6; j++) {
        const u = j/6;
        const fan = [
          new V(s*(4.65+0.45*u),0.18,25.42),
          new V(s*(4.59+0.63*u),2.95-1.3*u,25.63),
          new V(s*(4.12+2.53*u),4.95-1.68*u,25.94+0.38*u),
          new V(s*(2.85+5.94*u),6.09-1.84*Math.sin(u*2.4),26.14+0.42*u),
          new V(s*(0.06+11.42*u),7.06-1.16*Math.sin(u*Math.PI)+1.04*u**4,26.34)
        ];
        ribs.strand(fan, t => (j===0 || j===6 ? 0.23 : 0.125)*(1-0.84*t**4), 22, 7);
        const seam = fan.map(p => p.clone().add(new V(-s*0.05,0, j===0 || j===6 ? 0.22 : 0.117)));
        (j%2 ? luminous : edges).strand(seam, t => 0.031*(1-0.8*t**4), 18, 4);
        if (last) panel(last,fan);
        last = fan;
      }
      // White inner vaults visually connect the outer entry to the straight bridge.
      for (let j = 0; j < 4; j++) {
        const z = 24.2 - j*3.08;
        const curve = [new V(s*6.8,1.6,z),new V(s*6.62,3.17,z),
          new V(s*5,4.86,z),new V(s*2.45,5.53,z),new V(0,5.75,z)];
        ribs.strand(curve,t => 0.21-0.15*t,16,7);
        luminous.strand(curve.map(p => p.clone().add(new V(-s*0.06,-0.125,0))),0.026,16,4);
      }
      // Layer plantings on top of the existing stone sills and under the eaves.
      for (let i = 0; i < 310; i++) {
        const u = random(), top = i%2 === 0;
        const x = s * (top ? 3.45+7.5*u : 5.05+4.9*u);
        const y = top ? 7.01 - 0.75*u : 1.58;
        const p = new V(x, y + random()*0.42, (top ? 26.3 : 25.48) + random()*0.25);
        fronds.add(p, 0.19+random()*0.36, [0x096164,0x3d9867,0x8ec465,0x1e7d60][i%4],
          random()*tau, random()*1.75-1);
        if (top && i%10===0) pendants(fronds, p, 0.44 + random()**2 * 2.15, i%30 ? 0x62b685 : 0xffb895);
        if (!top && i%5===1) fronds.add(p.add(new V(0,0.25,0.1)),0.15,0xffbc89,random()*tau,-1.2);
      }
      // Luminous seeds suspended at graduated heights either side of the sightline.
      for (let i = 0; i < 7; i++) {
        const x = (1.68 + i*0.38)*s, z = 25.94;
        const y = 6.73 - (x*x)*0.122;
        const h = y - 0.67 - (i%3)*0.27;
        edges.strand([new V(x,y,z),new V(x,h,z)],0.012,2,4);
        luminous.strand([new V(x,h+0.13,z),new V(x,h-0.18,z)],t=>0.008+Math.sin(Math.PI*t)*0.063,6);
        motes.push(x,h,z);
      }
    }
    const glass = new THREE.BufferGeometry();
    glass.setAttribute('position',new THREE.Float32BufferAttribute(panes,3));
    glass.setIndex(faces);
    glass.computeVertexNormals();
    const fanGlass = new THREE.Mesh(glass,new THREE.MeshStandardMaterial({
      color: 0x59cece, roughness: 0.16, metalness: 0.24, envMapIntensity: 1.4,
      emissive: 0x0b5853, transparent: true, opacity: 0.44, depthWrite: false, side: THREE.DoubleSide
    }));
    fanGlass.material.forceSinglePass = true;
    scene.add(fanGlass);
    ribs.finish();
    decorObjects.push(luminous.finish());
    decorObjects.push(edges.finish());
    fronds.finish();
  }

  // The flush blue inlays follow the curb of the bridge, leaving the walking surface intact.
  function causeway() {
    const inlay = braid(gold, 'Genesis · promenade');
    const lines = braid(vein, 'Genesis · guiding light');
    const lotus = foliage('Genesis · water lilies');
    // Single batch of contact shadows grounds the piers, columns and planters.
    const contact = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1), shadow, 14);
    const stamp = new THREE.Object3D();
    stamp.rotation.x = -Math.PI/2;
    let index = 0;
    for (const s of [-1,1]) {
      for (const [x,z,w,d] of [[4.64,25.4,3,2.6],[4,23,1.8,1.6],[8.4,21.5,3,3],
        [6.8,15.2,3.4,2.6],[6.8,18.4,3.4,2.6],[6.8,21.6,3.4,2.6],[6.8,24.2,3.4,2.6]]) {
        stamp.position.set(s*x,0.078,z);
        stamp.scale.set(w,d,1);
        stamp.updateMatrix();
        contact.setMatrixAt(index++, stamp.matrix);
      }
    }
    scene.add(contact);
    decorObjects.push(contact);
    const enamel = new THREE.MeshBasicMaterial({ color: 0x125461 });
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.38,64), enamel);
    disc.rotation.x = -Math.PI/2;
    disc.position.set(0,0.069,28.85);
    scene.add(disc);
    for (const r of [0.24,1.28,1.4,1.56]) {
      const path = Array.from({length: 49}, (_,i) => polar(i*tau/48,r,0.08).add(new V(0,0,28.85)));
      (r===1.28 ? lines : inlay).strand(path, r===1.4 ? 0.038 : 0.017,64,5);
    }
    for (let i=0;i<12;i++) {
      const a = tau*i/12;
      const path = [[0,0.23],[-0.27,0.71],[0,1.19],[0.27,0.71],[0,0.23]]
        .map(([b,r]) => polar(a+b,r,0.085).add(new V(0,0,28.85)));
      (i%3 ? inlay : lines).strand(path,0.014,16,4);
    }
    for (const s of [-1,1]) {
      const inset = new THREE.Mesh(new THREE.PlaneGeometry(1.94,9.56),water);
      inset.rotation.x = -Math.PI/2;
      inset.position.set(3.43*s,0.071,30.42);
      scene.add(inset);
      for (const x of [2.45,4.42]) {
        inlay.strand([new V(x*s,0.072,25.59),new V(x*s,0.072,35.2)],0.03,2);
      }
      lines.strand([new V(s*1.67,0.09,35.2),new V(s*1.89,0.09,28.8),
        new V(s*1.67,0.09,25.6),new V(s*1.66,0.09,22.9)],0.022);
      lines.strand([new V(s*1.56,0.229,22.7),new V(s*1.56,0.229,15.3)],0.021,2);
      for (let i = 0; i < 15; i++) {
        const p = i < 9 ? new V(s*(6.1+random()*0.82),0.147,26+i*0.89) :
          new V(s*(2.28+random()*0.39),0.188,17.3+(i-9)*0.67);
        for (let j = 0; j < 8; j++) {
          const a = tau*j/8;
          lotus.add(p.clone().add(polar(a,0.17,random()*0.022)),0.21,0x339882,1.57-a,0.03,1.6);
          if (i%3) lotus.add(p.clone().add(polar(a,0.078,0.092)),0.135,
            j%2 ? 0xffaf96 : 0xffedc4,1.57-a, -0.8);
        }
        if (i%3) motes.push(p.x,p.y+0.19,p.z);
      }
    }
    lotus.finish();
    inlay.finish();
    lines.finish();
  }

  // Align the open arc with the painted moon as seen from the terrace landing.
  // Its two feet share the planters' existing footprints.
  function observatory() {
    const bow = braid(porcelain, 'Genesis · lunar arch');
    const leaflets = foliage('Genesis · terrace jasmine');
    const trim = braid(gold, 'Genesis · meridian');
    const x = 33 + 3.65*Math.cos(0.8), span = 3.65*Math.sin(0.8);
    for (let j = 0; j < 3; j++) {
      const arc = [];
      for (let i = 0; i <= 18; i++) {
        const a = Math.PI*i/18, h = Math.sin(a);
        arc.push(new V(x+(j-1)*0.92*h, 0.56+(4.28+j*0.13)*h,
          13+span*Math.cos(a)*(1+0.14*h)));
      }
      bow.strand(arc, t => 0.115-0.064*Math.sin(Math.PI*t), 36, 8);
      trim.strand(arc.map(p => p.clone().add(new V(-0.042,-0.062,0))), 0.025, 36);
      if (j === 1) for (const s of [-1,1]) {
        for (let i = 0; i < 65; i++) {
          const a = 0.13+random()*0.83, h = Math.sin(a);
          const p = new V(x+random()*0.42-0.21, 0.56+4.41*h, 13+s*span*Math.cos(a)*(1+0.14*h));
          leaflets.add(p,0.19+0.18*random(),i%5 ? 0x279674 : 0xffe5ac,random()*tau,random()*2-1);
          if (i%9===0 && a>0.52) pendants(leaflets,p,0.3+random()*0.74,0x93d89d);
        }
      }
    }
    bow.finish();
    decorObjects.push(trim.finish());
    leaflets.finish();
  }

  // Swept ceramic roof fins tie the two asymmetrical galleries back to the rotunda.
  // A folded cross section gives each fin a teal underside without dynamic shadows.
  function roofWings() {
    const positions = [], colors = [], indices = [];
    const steps = 26, strips = 6;
    const profile = [0x3c8b97,0x86c4cd,0xf5ffff,0xffffff,0xdbf4f3,0x8cc1c8,0x438693];
    for (const side of [-1,1]) {
      const base = side < 0 ? 6.35 : 8.22;
      for (let j = -3; j <= 3; j++) {
        const u = j/3, spread = Math.abs(u);
        const start = positions.length/3;
        for (let i = 0; i <= steps; i++) {
          const t = i/steps;
          const z = u*(5.6+5.8*Math.sin(2.2*t));
          const x = (1-t)*Math.sqrt(9.2**2-(5.6*u)**2) + t*(34-6*spread);
          const rise = 0.5+0.5*Math.cos(Math.PI*Math.min(1,t/0.72));
          const y = base + (11.8-base)*rise + (1.68-1.52*spread)*(1-rise)
            + (5.2-2.9*spread)*Math.pow(Math.max(0,(t-0.65)/0.35),2);
          const width = (0.89+0.91*Math.sin(t*Math.PI))*(1-0.99*t**6);
          for (let k=0; k<=strips; k++) {
            const v = 2*k/strips-1;
            const h = width*(0.48-0.62*v*v);
            positions.push(side*(x + v*u*width*0.45),y+h,z+v*width);
            colors.push(...new THREE.Color(profile[k]).toArray());
            if (!i || !k) continue;
            const b = start+i*(strips+1)+k, a = b-strips-1;
            if (side > 0) indices.push(a-1,a,b, a-1,b,b-1);
            else indices.push(a-1,b,a, a-1,b-1,b);
          }
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions,3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const shell = porcelain.clone();
    shell.side = THREE.DoubleSide;
    shell.vertexColors = true;
    const fins = new THREE.Mesh(geo,shell);
    fins.name = 'Genesis · roof wings';
    scene.add(fins);
  }

  roofWings();
  observatory();
  lifeTree();
  gate();
  causeway();
  const stars = new THREE.BufferGeometry();
  stars.setAttribute('position', new THREE.Float32BufferAttribute(motes,3));
  const seeds = new THREE.Points(stars, new THREE.PointsMaterial({
    size: 0.72, color: 0xffdf96, transparent: true, map: glowMap, opacity: 0.92,
    depthWrite: false, blending: THREE.AdditiveBlending
  }));
  scene.add(seeds);
  decorObjects.push(seeds);
}
