import{M as v,O as Ae,B as fe,F as le,S,U as H,V as M,W as N,H as G,N as De,C as Be,a as x,b as p,A as de,c as Fe,R as Ue,d as Le,e as Ie,L as Ne,f as Ge,g as ke,h as pe,i as Oe,j as je,k as Qe,P as Ve,l as X,m as me,n as He,o as We,p as Xe,q as $e,r as ge,s as ve,t as qe,D as we,u as ee,v as y,w as F,G as te,x as Ke,y as Ye,z as Ze,E as Je,I as et,J as tt,K as st,Q as $,T as se,X as at,Y as he}from"./meshopt_decoder.module-C3wTP5fB.js";const Me={name:"CopyShader",uniforms:{tDiffuse:{value:null},opacity:{value:1}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform float opacity;

		uniform sampler2D tDiffuse;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );
			gl_FragColor = opacity * texel;


		}`};class E{constructor(){this.isPass=!0,this.enabled=!0,this.needsSwap=!0,this.clear=!1,this.renderToScreen=!1}setSize(){}render(){console.error("THREE.Pass: .render() must be implemented in derived pass.")}dispose(){}}const it=new Ae(-1,1,1,-1,0,1);class ot extends fe{constructor(){super(),this.setAttribute("position",new le([-1,3,0,-1,-1,0,3,-1,0],3)),this.setAttribute("uv",new le([0,2,0,0,2,0],2))}}const rt=new ot;class ae{constructor(e){this._mesh=new v(rt,e)}dispose(){this._mesh.geometry.dispose()}render(e){e.render(this._mesh,it)}get material(){return this._mesh.material}set material(e){this._mesh.material=e}}class nt extends E{constructor(e,s){super(),this.textureID=s!==void 0?s:"tDiffuse",e instanceof S?(this.uniforms=e.uniforms,this.material=e):e&&(this.uniforms=H.clone(e.uniforms),this.material=new S({name:e.name!==void 0?e.name:"unspecified",defines:Object.assign({},e.defines),uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader})),this.fsQuad=new ae(this.material)}render(e,s,a){this.uniforms[this.textureID]&&(this.uniforms[this.textureID].value=a.texture),this.fsQuad.material=this.material,this.renderToScreen?(e.setRenderTarget(null),this.fsQuad.render(e)):(e.setRenderTarget(s),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this.fsQuad.render(e))}dispose(){this.material.dispose(),this.fsQuad.dispose()}}class ce extends E{constructor(e,s){super(),this.scene=e,this.camera=s,this.clear=!0,this.needsSwap=!1,this.inverse=!1}render(e,s,a){const r=e.getContext(),t=e.state;t.buffers.color.setMask(!1),t.buffers.depth.setMask(!1),t.buffers.color.setLocked(!0),t.buffers.depth.setLocked(!0);let o,n;this.inverse?(o=0,n=1):(o=1,n=0),t.buffers.stencil.setTest(!0),t.buffers.stencil.setOp(r.REPLACE,r.REPLACE,r.REPLACE),t.buffers.stencil.setFunc(r.ALWAYS,o,4294967295),t.buffers.stencil.setClear(n),t.buffers.stencil.setLocked(!0),e.setRenderTarget(a),this.clear&&e.clear(),e.render(this.scene,this.camera),e.setRenderTarget(s),this.clear&&e.clear(),e.render(this.scene,this.camera),t.buffers.color.setLocked(!1),t.buffers.depth.setLocked(!1),t.buffers.color.setMask(!0),t.buffers.depth.setMask(!0),t.buffers.stencil.setLocked(!1),t.buffers.stencil.setFunc(r.EQUAL,1,4294967295),t.buffers.stencil.setOp(r.KEEP,r.KEEP,r.KEEP),t.buffers.stencil.setLocked(!0)}}class lt extends E{constructor(){super(),this.needsSwap=!1}render(e){e.state.buffers.stencil.setLocked(!1),e.state.buffers.stencil.setTest(!1)}}class ht{constructor(e,s){if(this.renderer=e,this._pixelRatio=e.getPixelRatio(),s===void 0){const a=e.getSize(new M);this._width=a.width,this._height=a.height,s=new N(this._width*this._pixelRatio,this._height*this._pixelRatio,{type:G}),s.texture.name="EffectComposer.rt1"}else this._width=s.width,this._height=s.height;this.renderTarget1=s,this.renderTarget2=s.clone(),this.renderTarget2.texture.name="EffectComposer.rt2",this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2,this.renderToScreen=!0,this.passes=[],this.copyPass=new nt(Me),this.copyPass.material.blending=De,this.clock=new Be}swapBuffers(){const e=this.readBuffer;this.readBuffer=this.writeBuffer,this.writeBuffer=e}addPass(e){this.passes.push(e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}insertPass(e,s){this.passes.splice(s,0,e),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}removePass(e){const s=this.passes.indexOf(e);s!==-1&&this.passes.splice(s,1)}isLastEnabledPass(e){for(let s=e+1;s<this.passes.length;s++)if(this.passes[s].enabled)return!1;return!0}render(e){e===void 0&&(e=this.clock.getDelta());const s=this.renderer.getRenderTarget();let a=!1;for(let r=0,t=this.passes.length;r<t;r++){const o=this.passes[r];if(o.enabled!==!1){if(o.renderToScreen=this.renderToScreen&&this.isLastEnabledPass(r),o.render(this.renderer,this.writeBuffer,this.readBuffer,e,a),o.needsSwap){if(a){const n=this.renderer.getContext(),l=this.renderer.state.buffers.stencil;l.setFunc(n.NOTEQUAL,1,4294967295),this.copyPass.render(this.renderer,this.writeBuffer,this.readBuffer,e),l.setFunc(n.EQUAL,1,4294967295)}this.swapBuffers()}ce!==void 0&&(o instanceof ce?a=!0:o instanceof lt&&(a=!1))}}this.renderer.setRenderTarget(s)}reset(e){if(e===void 0){const s=this.renderer.getSize(new M);this._pixelRatio=this.renderer.getPixelRatio(),this._width=s.width,this._height=s.height,e=this.renderTarget1.clone(),e.setSize(this._width*this._pixelRatio,this._height*this._pixelRatio)}this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.renderTarget1=e,this.renderTarget2=e.clone(),this.writeBuffer=this.renderTarget1,this.readBuffer=this.renderTarget2}setSize(e,s){this._width=e,this._height=s;const a=this._width*this._pixelRatio,r=this._height*this._pixelRatio;this.renderTarget1.setSize(a,r),this.renderTarget2.setSize(a,r);for(let t=0;t<this.passes.length;t++)this.passes[t].setSize(a,r)}setPixelRatio(e){this._pixelRatio=e,this.setSize(this._width,this._height)}dispose(){this.renderTarget1.dispose(),this.renderTarget2.dispose(),this.copyPass.dispose()}}class ct extends E{constructor(e,s,a=null,r=null,t=null){super(),this.scene=e,this.camera=s,this.overrideMaterial=a,this.clearColor=r,this.clearAlpha=t,this.clear=!0,this.clearDepth=!1,this.needsSwap=!1,this._oldClearColor=new x}render(e,s,a){const r=e.autoClear;e.autoClear=!1;let t,o;this.overrideMaterial!==null&&(o=this.scene.overrideMaterial,this.scene.overrideMaterial=this.overrideMaterial),this.clearColor!==null&&(e.getClearColor(this._oldClearColor),e.setClearColor(this.clearColor,e.getClearAlpha())),this.clearAlpha!==null&&(t=e.getClearAlpha(),e.setClearAlpha(this.clearAlpha)),this.clearDepth==!0&&e.clearDepth(),e.setRenderTarget(this.renderToScreen?null:a),this.clear===!0&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),e.render(this.scene,this.camera),this.clearColor!==null&&e.setClearColor(this._oldClearColor),this.clearAlpha!==null&&e.setClearAlpha(t),this.overrideMaterial!==null&&(this.scene.overrideMaterial=o),e.autoClear=r}}const ut={uniforms:{tDiffuse:{value:null},luminosityThreshold:{value:1},smoothWidth:{value:1},defaultColor:{value:new x(0)},defaultOpacity:{value:0}},vertexShader:`

		varying vec2 vUv;

		void main() {

			vUv = uv;

			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`

		uniform sampler2D tDiffuse;
		uniform vec3 defaultColor;
		uniform float defaultOpacity;
		uniform float luminosityThreshold;
		uniform float smoothWidth;

		varying vec2 vUv;

		void main() {

			vec4 texel = texture2D( tDiffuse, vUv );

			float v = luminance( texel.xyz );

			vec4 outputColor = vec4( defaultColor.rgb, defaultOpacity );

			float alpha = smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, v );

			gl_FragColor = mix( outputColor, texel, alpha );

		}`};class z extends E{constructor(e,s,a,r){super(),this.strength=s!==void 0?s:1,this.radius=a,this.threshold=r,this.resolution=e!==void 0?new M(e.x,e.y):new M(256,256),this.clearColor=new x(0,0,0),this.renderTargetsHorizontal=[],this.renderTargetsVertical=[],this.nMips=5;let t=Math.round(this.resolution.x/2),o=Math.round(this.resolution.y/2);this.renderTargetBright=new N(t,o,{type:G}),this.renderTargetBright.texture.name="UnrealBloomPass.bright",this.renderTargetBright.texture.generateMipmaps=!1;for(let f=0;f<this.nMips;f++){const w=new N(t,o,{type:G});w.texture.name="UnrealBloomPass.h"+f,w.texture.generateMipmaps=!1,this.renderTargetsHorizontal.push(w);const P=new N(t,o,{type:G});P.texture.name="UnrealBloomPass.v"+f,P.texture.generateMipmaps=!1,this.renderTargetsVertical.push(P),t=Math.round(t/2),o=Math.round(o/2)}const n=ut;this.highPassUniforms=H.clone(n.uniforms),this.highPassUniforms.luminosityThreshold.value=r,this.highPassUniforms.smoothWidth.value=.01,this.materialHighPassFilter=new S({uniforms:this.highPassUniforms,vertexShader:n.vertexShader,fragmentShader:n.fragmentShader}),this.separableBlurMaterials=[];const l=[3,5,7,9,11];t=Math.round(this.resolution.x/2),o=Math.round(this.resolution.y/2);for(let f=0;f<this.nMips;f++)this.separableBlurMaterials.push(this.getSeparableBlurMaterial(l[f])),this.separableBlurMaterials[f].uniforms.invSize.value=new M(1/t,1/o),t=Math.round(t/2),o=Math.round(o/2);this.compositeMaterial=this.getCompositeMaterial(this.nMips),this.compositeMaterial.uniforms.blurTexture1.value=this.renderTargetsVertical[0].texture,this.compositeMaterial.uniforms.blurTexture2.value=this.renderTargetsVertical[1].texture,this.compositeMaterial.uniforms.blurTexture3.value=this.renderTargetsVertical[2].texture,this.compositeMaterial.uniforms.blurTexture4.value=this.renderTargetsVertical[3].texture,this.compositeMaterial.uniforms.blurTexture5.value=this.renderTargetsVertical[4].texture,this.compositeMaterial.uniforms.bloomStrength.value=s,this.compositeMaterial.uniforms.bloomRadius.value=.1;const u=[1,.8,.6,.4,.2];this.compositeMaterial.uniforms.bloomFactors.value=u,this.bloomTintColors=[new p(1,1,1),new p(1,1,1),new p(1,1,1),new p(1,1,1),new p(1,1,1)],this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors;const m=Me;this.copyUniforms=H.clone(m.uniforms),this.blendMaterial=new S({uniforms:this.copyUniforms,vertexShader:m.vertexShader,fragmentShader:m.fragmentShader,blending:de,depthTest:!1,depthWrite:!1,transparent:!0}),this.enabled=!0,this.needsSwap=!1,this._oldClearColor=new x,this.oldClearAlpha=1,this.basic=new Fe,this.fsQuad=new ae(null)}dispose(){for(let e=0;e<this.renderTargetsHorizontal.length;e++)this.renderTargetsHorizontal[e].dispose();for(let e=0;e<this.renderTargetsVertical.length;e++)this.renderTargetsVertical[e].dispose();this.renderTargetBright.dispose();for(let e=0;e<this.separableBlurMaterials.length;e++)this.separableBlurMaterials[e].dispose();this.compositeMaterial.dispose(),this.blendMaterial.dispose(),this.basic.dispose(),this.fsQuad.dispose()}setSize(e,s){let a=Math.round(e/2),r=Math.round(s/2);this.renderTargetBright.setSize(a,r);for(let t=0;t<this.nMips;t++)this.renderTargetsHorizontal[t].setSize(a,r),this.renderTargetsVertical[t].setSize(a,r),this.separableBlurMaterials[t].uniforms.invSize.value=new M(1/a,1/r),a=Math.round(a/2),r=Math.round(r/2)}render(e,s,a,r,t){e.getClearColor(this._oldClearColor),this.oldClearAlpha=e.getClearAlpha();const o=e.autoClear;e.autoClear=!1,e.setClearColor(this.clearColor,0),t&&e.state.buffers.stencil.setTest(!1),this.renderToScreen&&(this.fsQuad.material=this.basic,this.basic.map=a.texture,e.setRenderTarget(null),e.clear(),this.fsQuad.render(e)),this.highPassUniforms.tDiffuse.value=a.texture,this.highPassUniforms.luminosityThreshold.value=this.threshold,this.fsQuad.material=this.materialHighPassFilter,e.setRenderTarget(this.renderTargetBright),e.clear(),this.fsQuad.render(e);let n=this.renderTargetBright;for(let l=0;l<this.nMips;l++)this.fsQuad.material=this.separableBlurMaterials[l],this.separableBlurMaterials[l].uniforms.colorTexture.value=n.texture,this.separableBlurMaterials[l].uniforms.direction.value=z.BlurDirectionX,e.setRenderTarget(this.renderTargetsHorizontal[l]),e.clear(),this.fsQuad.render(e),this.separableBlurMaterials[l].uniforms.colorTexture.value=this.renderTargetsHorizontal[l].texture,this.separableBlurMaterials[l].uniforms.direction.value=z.BlurDirectionY,e.setRenderTarget(this.renderTargetsVertical[l]),e.clear(),this.fsQuad.render(e),n=this.renderTargetsVertical[l];this.fsQuad.material=this.compositeMaterial,this.compositeMaterial.uniforms.bloomStrength.value=this.strength,this.compositeMaterial.uniforms.bloomRadius.value=this.radius,this.compositeMaterial.uniforms.bloomTintColors.value=this.bloomTintColors,e.setRenderTarget(this.renderTargetsHorizontal[0]),e.clear(),this.fsQuad.render(e),this.fsQuad.material=this.blendMaterial,this.copyUniforms.tDiffuse.value=this.renderTargetsHorizontal[0].texture,t&&e.state.buffers.stencil.setTest(!0),this.renderToScreen?(e.setRenderTarget(null),this.fsQuad.render(e)):(e.setRenderTarget(a),this.fsQuad.render(e)),e.setClearColor(this._oldClearColor,this.oldClearAlpha),e.autoClear=o}getSeparableBlurMaterial(e){const s=[];for(let a=0;a<e;a++)s.push(.39894*Math.exp(-.5*a*a/(e*e))/e);return new S({defines:{KERNEL_RADIUS:e},uniforms:{colorTexture:{value:null},invSize:{value:new M(.5,.5)},direction:{value:new M(.5,.5)},gaussianCoefficients:{value:s}},vertexShader:`varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,fragmentShader:`#include <common>
				varying vec2 vUv;
				uniform sampler2D colorTexture;
				uniform vec2 invSize;
				uniform vec2 direction;
				uniform float gaussianCoefficients[KERNEL_RADIUS];

				void main() {
					float weightSum = gaussianCoefficients[0];
					vec3 diffuseSum = texture2D( colorTexture, vUv ).rgb * weightSum;
					for( int i = 1; i < KERNEL_RADIUS; i ++ ) {
						float x = float(i);
						float w = gaussianCoefficients[i];
						vec2 uvOffset = direction * invSize * x;
						vec3 sample1 = texture2D( colorTexture, vUv + uvOffset ).rgb;
						vec3 sample2 = texture2D( colorTexture, vUv - uvOffset ).rgb;
						diffuseSum += (sample1 + sample2) * w;
						weightSum += 2.0 * w;
					}
					gl_FragColor = vec4(diffuseSum/weightSum, 1.0);
				}`})}getCompositeMaterial(e){return new S({defines:{NUM_MIPS:e},uniforms:{blurTexture1:{value:null},blurTexture2:{value:null},blurTexture3:{value:null},blurTexture4:{value:null},blurTexture5:{value:null},bloomStrength:{value:1},bloomFactors:{value:null},bloomTintColors:{value:null},bloomRadius:{value:0}},vertexShader:`varying vec2 vUv;
				void main() {
					vUv = uv;
					gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
				}`,fragmentShader:`varying vec2 vUv;
				uniform sampler2D blurTexture1;
				uniform sampler2D blurTexture2;
				uniform sampler2D blurTexture3;
				uniform sampler2D blurTexture4;
				uniform sampler2D blurTexture5;
				uniform float bloomStrength;
				uniform float bloomRadius;
				uniform float bloomFactors[NUM_MIPS];
				uniform vec3 bloomTintColors[NUM_MIPS];

				float lerpBloomFactor(const in float factor) {
					float mirrorFactor = 1.2 - factor;
					return mix(factor, mirrorFactor, bloomRadius);
				}

				void main() {
					gl_FragColor = bloomStrength * ( lerpBloomFactor(bloomFactors[0]) * vec4(bloomTintColors[0], 1.0) * texture2D(blurTexture1, vUv) +
						lerpBloomFactor(bloomFactors[1]) * vec4(bloomTintColors[1], 1.0) * texture2D(blurTexture2, vUv) +
						lerpBloomFactor(bloomFactors[2]) * vec4(bloomTintColors[2], 1.0) * texture2D(blurTexture3, vUv) +
						lerpBloomFactor(bloomFactors[3]) * vec4(bloomTintColors[3], 1.0) * texture2D(blurTexture4, vUv) +
						lerpBloomFactor(bloomFactors[4]) * vec4(bloomTintColors[4], 1.0) * texture2D(blurTexture5, vUv) );
				}`})}}z.BlurDirectionX=new M(1,0);z.BlurDirectionY=new M(0,1);const ft={name:"OutputShader",uniforms:{tDiffuse:{value:null},toneMappingExposure:{value:1}},vertexShader:`
		precision highp float;

		uniform mat4 modelViewMatrix;
		uniform mat4 projectionMatrix;

		attribute vec3 position;
		attribute vec2 uv;

		varying vec2 vUv;

		void main() {

			vUv = uv;
			gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );

		}`,fragmentShader:`
	
		precision highp float;

		uniform sampler2D tDiffuse;

		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>

		varying vec2 vUv;

		void main() {

			gl_FragColor = texture2D( tDiffuse, vUv );

			// tone mapping

			#ifdef LINEAR_TONE_MAPPING

				gl_FragColor.rgb = LinearToneMapping( gl_FragColor.rgb );

			#elif defined( REINHARD_TONE_MAPPING )

				gl_FragColor.rgb = ReinhardToneMapping( gl_FragColor.rgb );

			#elif defined( CINEON_TONE_MAPPING )

				gl_FragColor.rgb = CineonToneMapping( gl_FragColor.rgb );

			#elif defined( ACES_FILMIC_TONE_MAPPING )

				gl_FragColor.rgb = ACESFilmicToneMapping( gl_FragColor.rgb );

			#elif defined( AGX_TONE_MAPPING )

				gl_FragColor.rgb = AgXToneMapping( gl_FragColor.rgb );

			#elif defined( NEUTRAL_TONE_MAPPING )

				gl_FragColor.rgb = NeutralToneMapping( gl_FragColor.rgb );

			#endif

			// color space

			#ifdef SRGB_TRANSFER

				gl_FragColor = sRGBTransferOETF( gl_FragColor );

			#endif

		}`};class dt extends E{constructor(){super();const e=ft;this.uniforms=H.clone(e.uniforms),this.material=new Ue({name:e.name,uniforms:this.uniforms,vertexShader:e.vertexShader,fragmentShader:e.fragmentShader}),this.fsQuad=new ae(this.material),this._outputColorSpace=null,this._toneMapping=null}render(e,s,a){this.uniforms.tDiffuse.value=a.texture,this.uniforms.toneMappingExposure.value=e.toneMappingExposure,(this._outputColorSpace!==e.outputColorSpace||this._toneMapping!==e.toneMapping)&&(this._outputColorSpace=e.outputColorSpace,this._toneMapping=e.toneMapping,this.material.defines={},Le.getTransfer(this._outputColorSpace)===Ie&&(this.material.defines.SRGB_TRANSFER=""),this._toneMapping===Ne?this.material.defines.LINEAR_TONE_MAPPING="":this._toneMapping===Ge?this.material.defines.REINHARD_TONE_MAPPING="":this._toneMapping===ke?this.material.defines.CINEON_TONE_MAPPING="":this._toneMapping===pe?this.material.defines.ACES_FILMIC_TONE_MAPPING="":this._toneMapping===Oe?this.material.defines.AGX_TONE_MAPPING="":this._toneMapping===je&&(this.material.defines.NEUTRAL_TONE_MAPPING=""),this.material.needsUpdate=!0),this.renderToScreen===!0?(e.setRenderTarget(null),this.fsQuad.render(e)):(e.setRenderTarget(s),this.clear&&e.clear(e.autoClearColor,e.autoClearDepth,e.autoClearStencil),this.fsQuad.render(e))}dispose(){this.material.dispose(),this.fsQuad.dispose()}}const xe=document.getElementById("canvas"),pt=document.getElementById("lfill"),mt=document.getElementById("loader"),g=new Qe({canvas:xe,antialias:!0,powerPreference:"high-performance"});g.setPixelRatio(Math.min(window.devicePixelRatio||1,2));g.setSize(window.innerWidth,window.innerHeight);g.shadowMap.enabled=!0;g.shadowMap.type=Ve;g.toneMapping=pe;g.toneMappingExposure=1.1;g.outputColorSpace=X;const c=new me;c.fog=new He(15912870,.0068);const _=new We(42,window.innerWidth/window.innerHeight,.4,340);_.position.set(28,17,34);const U=new ht(g);U.addPass(new ct(c,_));const A=new z(new M(window.innerWidth,window.innerHeight),.28,.55,.85);U.addPass(A);U.addPass(new dt);const b=new Xe(_,xe);b.enableDamping=!0;b.dampingFactor=.07;b.target.set(0,1.4,2);b.minDistance=8;b.maxDistance=82;b.maxPolarAngle=Math.PI*.47;b.minPolarAngle=Math.PI*.14;b.update();const be=new $e(g),Se=new me;Se.add(new v(new ge(20,16,10),new S({side:ve,uniforms:{t:{value:new x(5999044)},m:{value:new x(16177332)},b:{value:new x(4940604)}},vertexShader:"varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",fragmentShader:"uniform vec3 t,m,b; varying vec3 vP; void main(){ float h=normalize(vP).y; vec3 c=h>=0.?mix(m,t,pow(h,.55)):mix(m,b,pow(-h,.55)); gl_FragColor=vec4(c,1.); }"})));c.environment=be.fromScene(Se,.04).texture;be.dispose();const d={topColor:{value:new x(3827609)},horizonColor:{value:new x(16173458)},sunDir:{value:new p(.65,.28,-.55).normalize()},sunColor:{value:new x(16768934)},sunGlow:{value:.9}},gt=new v(new ge(220,28,16),new S({side:ve,depthWrite:!1,uniforms:d,vertexShader:"varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",fragmentShader:`
      uniform vec3 topColor, horizonColor, sunDir, sunColor; uniform float sunGlow; varying vec3 vD;
      void main(){
        float h = clamp(vD.y, 0.0, 1.0);
        vec3 c = mix(horizonColor, topColor, pow(h, 0.55));
        float s = max(dot(normalize(vD), normalize(sunDir)), 0.0);
        c += sunColor * pow(s, 36.0) * sunGlow * 1.4;
        c += sunColor * pow(s, 6.0) * sunGlow * 0.28;
        gl_FragColor = vec4(c, 1.0);
      }
    `}));c.add(gt);const C=new qe(16771014,4942392,.95);c.add(C);const h=new we(16767395,2.5);h.position.set(42,24,-26);h.castShadow=!0;h.shadow.mapSize.set(2048,2048);const q=48;h.shadow.camera.left=-q;h.shadow.camera.right=q;h.shadow.camera.top=q;h.shadow.camera.bottom=-q;h.shadow.camera.near=6;h.shadow.camera.far=140;h.shadow.bias=-45e-5;h.shadow.normalBias=.04;c.add(h);const Ce=new we(10208498,.45);Ce.position.set(-32,22,30);c.add(Ce);function vt(){const i=document.createElement("canvas");i.width=512,i.height=512;const e=i.getContext("2d");e.fillStyle="#5d9242",e.fillRect(0,0,512,512);for(let a=0;a<85;a++){const r=Math.random()*512,t=Math.random()*512,o=18+Math.random()*60,n=e.createRadialGradient(r,t,2,r,t,o);n.addColorStop(0,Math.random()>.42?"rgba(146,192,82,0.28)":"rgba(54,96,38,0.26)"),n.addColorStop(1,"rgba(93,146,66,0)"),e.fillStyle=n,e.fillRect(r-o,t-o,o*2,o*2)}for(let a=0;a<7500;a++)e.fillStyle=Math.random()>.5?"rgba(170,210,96,0.22)":"rgba(46,84,34,0.22)",e.fillRect(Math.random()*512,Math.random()*512,2,4);const s=new $(i);return s.wrapS=s.wrapT=se,s.repeat.set(16,16),s.colorSpace=X,s.anisotropy=8,s}function wt(){const i=document.createElement("canvas");i.width=256,i.height=256;const e=i.getContext("2d");e.fillStyle="#808080",e.fillRect(0,0,256,256);for(let a=0;a<420;a++){const r=Math.random()*256,t=Math.random()*256,o=12+Math.random()*26,n=e.createRadialGradient(r,t,1,r,t,o),l=Math.random()>.5?215:48;n.addColorStop(0,`rgba(${l},${l},${l},0.22)`),n.addColorStop(1,"rgba(128,128,128,0)"),e.fillStyle=n,e.save(),e.translate(r,t),e.scale(1,.25),e.beginPath(),e.arc(0,0,o,0,Math.PI*2),e.fill(),e.restore()}const s=new $(i);return s.wrapS=s.wrapT=se,s.repeat.set(12,3),s}function Mt(){const i=document.createElement("canvas");i.width=256,i.height=256;const e=i.getContext("2d");e.fillStyle="#6c4527",e.fillRect(0,0,256,256);for(let a=0;a<256;a+=28)e.fillStyle="rgba(42,24,10,0.45)",e.fillRect(0,a,256,12),e.fillStyle="rgba(148,100,58,0.22)",e.fillRect(0,a+12,256,10);const s=new $(i);return s.wrapS=s.wrapT=se,s.colorSpace=X,s}const K=new ee(190,190,72,72);K.rotateX(-Math.PI/2);const L=K.attributes.position,D=i=>18.5+Math.sin(i*.08)*3.8;for(let i=0;i<L.count;i++){const e=L.getX(i),s=L.getZ(i),a=Math.hypot(e*.85,(s+2)*.95);let r=0;if(a>30){const o=(a-30)/55;r+=Math.pow(o,1.8)*20+Math.sin(e*.09)*Math.cos(s*.09)*Math.min(1,o)*4.2}const t=Math.abs(s-D(e));if(t<5.6&&e>-80&&e<80){const o=Math.cos(t/5.6*(Math.PI/2));r-=o*o*1.65}L.setY(i,r)}K.computeVertexNormals();const xt=new y({map:vt(),roughness:.94}),Te=new v(K,xt);Te.receiveShadow=!0;c.add(Te);const J=wt(),bt=new y({color:2260643,roughness:.12,metalness:.58,bumpMap:J,bumpScale:.25,transparent:!0,opacity:.9}),Y=new v(new ee(180,18),bt);Y.rotation.x=-Math.PI/2;Y.position.set(0,-.45,18.5);Y.receiveShadow=!0;c.add(Y);const _e=new y({color:12427378,roughness:.95}),ie=new v(new F(56,.08,3.8),_e);ie.position.set(0,.03,9.4);ie.receiveShadow=!0;c.add(ie);const oe=new v(new F(3.4,.08,22),_e);oe.position.set(0,.03,-1.5);oe.receiveShadow=!0;c.add(oe);const Z=new te,ye=new y({color:9132587,roughness:.86});for(let i=-4.8;i<=4.8;i+=.65){const e=new v(new F(3.4,.16,.55),ye);e.position.set(0,.3+Math.cos(i*.28)*.45,i),e.castShadow=!0,e.receiveShadow=!0,Z.add(e)}for(const i of[-1.55,1.55])for(let e=-4.2;e<=4.2;e+=2.1){const s=new v(new F(.18,1.05,.18),ye);s.position.set(i,.72+Math.cos(e*.28)*.45,e),s.castShadow=!0,Z.add(s)}Z.position.set(0,-.05,D(0));c.add(Z);const St=Mt(),Ct=new y({map:St,roughness:.92}),Tt=new y({color:8212266,roughness:.88}),Pe=[{x:6.8,z:2.2,w:6.8,d:4,crop:"wheat-4"},{x:6.8,z:-2.6,w:6.8,d:4,crop:"corn-4"},{x:14.5,z:2.2,w:6.6,d:4,crop:"carrot-4"},{x:14.5,z:-2.6,w:6.6,d:4,crop:"tomato-4"},{x:6.8,z:6.4,w:6.8,d:2.6,crop:"pumpkin-4"}];for(const i of Pe){const e=new v(new F(i.w+.36,.24,i.d+.36),Tt);e.position.set(i.x,.1,i.z),e.receiveShadow=!0,e.castShadow=!0,c.add(e);const s=new v(new ee(i.w,i.d),Ct);s.rotation.x=-Math.PI/2,s.position.set(i.x,.24,i.z),s.receiveShadow=!0,c.add(s)}const re=new Ke;re.setMeshoptDecoder(Ye);const B=new Map,k=[];function _t(i){return B.has(i)?Promise.resolve(B.get(i)):new Promise((e,s)=>{re.load(`./demo-models/${i}`,a=>{a.scene.traverse(r=>{if(r.isMesh&&(r.castShadow=!0,r.receiveShadow=!0,r.material?.isMeshStandardMaterial)){r.material=r.material.clone(),r.material.envMapIntensity=1.05;const t=(r.material.name||"").toLowerCase();/janela|window|vidro|glass|luz|lamp/.test(t)&&(r.material.emissive=new x(16764792),r.material.emissiveIntensity=.25,k.push(r.material))}}),B.set(i,a.scene),e(a.scene)},void 0,s)})}function yt(i,{width:e,height:s,depth:a}={}){const r=i.clone(!0),t=new he().setFromObject(r),o=new p;t.getSize(o);let n=1;e&&a?n=Math.min(e/Math.max(o.x,.01),a/Math.max(o.z,.01)):s?n=s/Math.max(o.y,.01):e&&(n=e/Math.max(Math.max(o.x,o.z),.01)),r.scale.setScalar(n);const l=new he().setFromObject(r),u=new p;l.getCenter(u),r.position.set(-u.x,-l.min.y,-u.z);const m=new te;return m.add(r),m}const Pt=()=>{const i=document.createElement("canvas");i.width=128,i.height=128;const e=i.getContext("2d"),s=e.createRadialGradient(64,64,2,64,64,64);s.addColorStop(0,"rgba(255,216,120,0.95)"),s.addColorStop(.4,"rgba(255,180,80,0.3)"),s.addColorStop(1,"rgba(255,160,60,0)"),e.fillStyle=s,e.fillRect(0,0,128,128);const a=new $(i);return a.colorSpace=X,a},O=new Ze({map:Pt(),transparent:!0,opacity:.45,blending:de,depthWrite:!1}),j=[];let R=null;const ze=[];async function zt(){const i=["agro/sede_sitio.glb","agro/curral_leiteria.glb","agro/granja_aves.glb","agro/silos_graos.glb","agro/viveiro_mudas.glb","agro/piscicultura.glb","nature/tree-1.glb","nature/tree-2.glb","nature/tree-3.glb","nature/bush-1.glb","nature/bush-2.glb","nature/grass-1.glb","nature/grass-2.glb","nature/rock-1.glb","nature/rock-2.glb","nature/horse.glb","vehicles/tractor.glb","vehicles/truck.glb","vehicles/delivery.glb","props/fence.glb","props/cart.glb","props/lantern.glb","props/hedge.glb","crops/wheat-4.glb","crops/corn-4.glb","crops/carrot-4.glb","crops/pumpkin-4.glb","crops/tomato-4.glb","crops/apple-crop.glb","crops/bush-berries-4.glb"];let e=0;await Promise.all(i.map(t=>_t(t).catch(()=>null).finally(()=>{e++,pt.style.width=`${Math.round(e/i.length*100)}%`}))),await Promise.all(["cow","sheep","pig"].map(t=>new Promise(o=>re.load(`./models/animals/${t}.glb`,n=>{n.scene.traverse(l=>{l.isMesh&&(l.castShadow=!0,l.receiveShadow=!0)}),B.set(`animals/${t}.glb`,n.scene),o()},void 0,o))));const s=(t,o,n,l,u=0,m=0)=>{const f=B.get(t);if(!f)return null;const w=yt(f,l);return w.position.set(o,m,n),w.rotation.y=u,c.add(w),w};s("agro/sede_sitio.glb",0,-13.5,{width:13.5,depth:11.5},0),s("agro/curral_leiteria.glb",15.2,-12.8,{width:12.5,depth:10.5},-.1),s("agro/silos_graos.glb",-12.8,-14.2,{width:9.8,depth:8.6},.05),s("agro/granja_aves.glb",-22.5,-10.5,{width:10.2,depth:8.5},.3),s("agro/viveiro_mudas.glb",-9.2,-2.5,{width:9.2,depth:7.4},0),s("agro/piscicultura.glb",-16.8,12.8,{width:11.5,depth:8.5},.15,-.05);for(let t=0;t<6;t++){const o=-19.5+t%3*3.8,n=-1.2+Math.floor(t/3)*3.8,l=s("crops/apple-crop.glb",o,n,{height:4.1},Math.random()*6);l&&j.push({obj:l,ph:Math.random()*6,amp:.025})}for(let t=0;t<5;t++)s("crops/bush-berries-4.glb",-18.5+t*2.2,6.2,{height:1.5},Math.random()*6);for(const t of Pe){const o=Math.floor(t.w/1.15),n=Math.floor(t.d/1.15),l=t.crop==="corn-4"?2.1:t.crop==="wheat-4"?1.5:t.crop==="pumpkin-4"?1.05:1.35;for(let u=0;u<n;u++)for(let m=0;m<o;m++){const f=t.x-t.w/2+.6+m*(t.w-1.2)/Math.max(1,o-1),w=t.z-t.d/2+.6+u*(t.d-1.2)/Math.max(1,n-1),P=s(`crops/${t.crop}.glb`,f,w,{height:l},Math.random()*6.2,.24);P&&(u+m)%2===0&&j.push({obj:P,ph:f+w,amp:.035})}}s("vehicles/tractor.glb",2.4,5.8,{width:3.6},-.65),s("props/cart.glb",-3.6,-5.8,{width:2.6},.45),R=s("vehicles/truck.glb",-14,9.5,{width:4.1},Math.PI/2);const a=[["animals/cow.glb",22.8,-1.5,2],["animals/cow.glb",25,2.5,1.9],["animals/sheep.glb",21.5,5.2,1.25],["animals/sheep.glb",24.4,6.2,1.2],["animals/pig.glb",22,1.8,1.05],["nature/horse.glb",26.2,-3.2,2.3]];for(const[t,o,n,l]of a){const u=s(t,o,n,{height:l},Math.random()*6);u&&ze.push({obj:u,cx:o,cz:n,tx:o,tz:n,wait:1+Math.random()*3,ph:Math.random()*6})}for(const[t,o]of[[-12,7.2],[-4,7.2],[4,7.2],[12,7.2],[20,7.2],[-2.2,13.8],[2.2,13.8]]){s("props/lantern.glb",t,o,{height:2.8},0);const n=new at(O);n.position.set(t,2.35,o),n.scale.set(2,2,1),c.add(n)}const r=["nature/tree-1.glb","nature/tree-2.glb","nature/tree-3.glb"];for(let t=0;t<64;t++){const o=t/64*Math.PI*2+(Math.random()-.5)*.08,n=29+t%4*5.2+Math.random()*5,l=Math.cos(o)*n,u=Math.sin(o)*n;if(Math.abs(u-D(l))<5.2)continue;const m=r[t%3],f=s(m,l,u,{height:5.2+Math.random()*3.8},Math.random()*6.2);f&&t%3===0&&j.push({obj:f,ph:t,amp:.014})}for(let t=0;t<28;t++){const o=(Math.random()-.5)*62,n=Math.random()>.5?1:-1,l=D(o)+n*(5.2+Math.random()*2.2);s(t%2===0?"nature/rock-1.glb":"nature/bush-1.glb",o,l,{height:1+Math.random()*1.1},Math.random()*6)}for(let t=0;t<90;t++){const o=(Math.random()-.5)*58,n=(Math.random()-.5)*44;Math.abs(n-D(o))<4.5||o>3&&o<19&&n>-5&&n<8||s(t%2===0?"nature/grass-1.glb":"nature/grass-2.glb",o,n,{height:.55+Math.random()*.45},Math.random()*6)}mt.classList.add("done")}const Ee=[],Q=new y({color:16774628,roughness:.95,transparent:!0,opacity:.72,depthWrite:!1});for(let i=0;i<12;i++){const e=new te;for(let s=0;s<3;s++){const a=new v(new Je(3.4+Math.random()*2.2,1),Q);a.position.set((s-1)*3,Math.random()*.6,0),a.scale.set(1.3,.45,.9),e.add(a)}e.position.set((Math.random()-.5)*140,38+Math.random()*12,-32+(Math.random()-.5)*65),c.add(e),Ee.push({g:e,sp:.8+Math.random()*1.1})}const ne=160,V=new Float32Array(ne*3);for(let i=0;i<ne;i++)V[i*3]=(Math.random()-.5)*56,V[i*3+1]=1+Math.random()*10,V[i*3+2]=(Math.random()-.5)*40;const W=new fe;W.setAttribute("position",new et(V,3));const Et=new tt({color:16771235,size:.28,transparent:!0,opacity:.65,depthWrite:!1});c.add(new st(W,Et));const Rt={valley:{pos:new p(28,17,34),tgt:new p(0,1.4,2)},farm:{pos:new p(6,9,12),tgt:new p(0,2.2,-10)},crops:{pos:new p(18,9.5,13.5),tgt:new p(9,1.2,1.5)},river:{pos:new p(-12,10,32),tgt:new p(2,.8,14)}};let T=null;function At(i){i==="golden"?(d.topColor.value.set(3827609),d.horizonColor.value.set(16173458),d.sunColor.value.set(16768934),d.sunGlow.value=.9,d.sunDir.value.set(.65,.28,-.55).normalize(),h.position.set(42,24,-26),h.color.set(16767395),h.intensity=2.5,C.color.set(16771014),C.intensity=.95,c.fog.color.set(15912870),Q.color.set(16773338),A.strength=.28,O.opacity=.42,k.forEach(e=>e.emissiveIntensity=.35),g.toneMappingExposure=1.1):i==="morning"?(d.topColor.value.set(3047113),d.horizonColor.value.set(14282746),d.sunColor.value.set(16774877),d.sunGlow.value=.45,d.sunDir.value.set(.4,.72,.35).normalize(),h.position.set(34,52,28),h.color.set(16775400),h.intensity=2.25,C.color.set(14676735),C.intensity=1.05,c.fog.color.set(14282746),Q.color.set(16777215),A.strength=.14,O.opacity=0,k.forEach(e=>e.emissiveIntensity=0),g.toneMappingExposure=1.04):(d.topColor.value.set(793136),d.horizonColor.value.set(3163497),d.sunColor.value.set(16754536),d.sunGlow.value=.5,d.sunDir.value.set(-.6,.08,-.7).normalize(),h.position.set(-40,14,-36),h.color.set(8959208),h.intensity=.85,C.color.set(3691130),C.intensity=.55,c.fog.color.set(1977927),Q.color.set(5203074),A.strength=.62,O.opacity=.92,k.forEach(e=>e.emissiveIntensity=1.8),g.toneMappingExposure=1.16)}document.querySelectorAll("[data-cam]").forEach(i=>i.addEventListener("click",()=>{document.querySelectorAll("[data-cam]").forEach(e=>e.classList.remove("active")),i.classList.add("active"),T=Rt[i.dataset.cam]}));document.querySelectorAll("[data-mood]").forEach(i=>i.addEventListener("click",()=>{document.querySelectorAll("[data-mood]").forEach(e=>e.classList.remove("active")),i.classList.add("active"),At(i.dataset.mood)}));b.addEventListener("start",()=>{T=null});window.addEventListener("resize",()=>{_.aspect=window.innerWidth/window.innerHeight,_.updateProjectionMatrix(),g.setSize(window.innerWidth,window.innerHeight),U.setSize(window.innerWidth,window.innerHeight),A.setSize(window.innerWidth,window.innerHeight)});let ue=performance.now(),I=0;function Re(i){requestAnimationFrame(Re);const e=Math.min(.05,(i-ue)/1e3);ue=i,I+=e,J.offset.x+=e*.032,J.offset.y+=e*.008;for(const a of Ee)a.g.position.x+=e*a.sp,a.g.position.x>75&&(a.g.position.x=-75);for(const a of j)a.obj.rotation.z=Math.sin(I*1.8+a.ph)*a.amp;R&&(R.position.x+=e*4.2,R.position.x>29&&(R.position.x=-29));for(const a of ze){const r=a.tx-a.obj.position.x,t=a.tz-a.obj.position.z,o=Math.hypot(r,t);o<.25?(a.wait-=e,a.wait<=0&&(a.tx=a.cx+(Math.random()-.5)*3.8,a.tz=a.cz+(Math.random()-.5)*3.8,a.wait=2+Math.random()*3.5)):(a.obj.position.x+=r/o*e*.7,a.obj.position.z+=t/o*e*.7,a.obj.rotation.y=Math.atan2(r,t),a.ph+=e*6,a.obj.position.y=Math.abs(Math.sin(a.ph))*.05)}const s=W.attributes.position.array;for(let a=0;a<ne;a++)s[a*3]+=Math.sin(I*.6+a)*e*.35,s[a*3+1]+=Math.cos(I*.8+a)*e*.14;W.attributes.position.needsUpdate=!0,T&&(_.position.lerp(T.pos,Math.min(1,e*3.5)),b.target.lerp(T.tgt,Math.min(1,e*3.5)),_.position.distanceTo(T.pos)<.15&&(T=null)),b.update(),U.render()}zt();requestAnimationFrame(Re);
