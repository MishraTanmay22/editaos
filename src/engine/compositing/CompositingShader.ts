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
 * Hardware-accelerated alpha compositing shader.
 * Output = foreground * alpha + base * (1 - alpha)
 * where base = original video with typography rendered over it.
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
  float maskAlpha = texture(u_maskTex, v_texCoord).r * u_foregroundOpacity;
  outColor = vec4(mix(baseColor.rgb, videoColor.rgb, maskAlpha), 1.0);
}
`;
