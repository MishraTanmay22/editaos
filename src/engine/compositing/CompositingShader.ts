export const BILLBOARD_VERTEX_SHADER = `#version 300 es
in vec2 a_position;
in vec2 a_texCoord;
out vec2 v_texCoord;

void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_texCoord = a_texCoord;
}
`;

/**
 * Hardware-accelerated straight-alpha compositing shader.
 * Matches Canvas 2D Porter-Duff source-over semantics:
 *   fgAlpha = maskAlpha * u_foregroundOpacity
 *   outAlpha = fgAlpha + baseColor.a * (1 - fgAlpha)
 *   outRGB   = (videoColor.rgb * fgAlpha + baseColor.rgb * baseColor.a * (1 - fgAlpha)) / max(outAlpha, 1e-5)
 */
export const BILLBOARD_FRAGMENT_SHADER = `#version 300 es
precision mediump float;

uniform sampler2D u_videoTex;
uniform sampler2D u_baseTex;
uniform sampler2D u_maskTex;
uniform float u_foregroundOpacity;
uniform int u_hasForeground;

in vec2 v_texCoord;
out vec4 outColor;

void main() {
  vec4 baseColor = texture(u_baseTex, v_texCoord);
  if (u_hasForeground == 0) {
    outColor = baseColor;
    return;
  }
  vec4 videoColor = texture(u_videoTex, v_texCoord);
  float fgAlpha = texture(u_maskTex, v_texCoord).r * u_foregroundOpacity * videoColor.a;
  float outAlpha = fgAlpha + baseColor.a * (1.0 - fgAlpha);
  if (outAlpha <= 1e-5) {
    outColor = vec4(0.0);
    return;
  }
  vec3 rgb = (videoColor.rgb * fgAlpha + baseColor.rgb * baseColor.a * (1.0 - fgAlpha)) / outAlpha;
  outColor = vec4(rgb, outAlpha);
}
`;
