import { describe, it, expect } from 'vitest';
import { createDefaultBillboardConfig, DEFAULT_TEXT_LAYER_ID } from '@/engine/billboard/BillboardConfig';
import { executeProjectCommand } from '@/engine/project/CommandLayer';
import type { ReelicProject } from '@/engine/project/ProjectSchema';
import { isSafeLocalOutputPath } from '@/engine/native/NativeCapabilities';

function makeProject(): ReelicProject {
  return {
    schemaVersion: 1,
    projectId: 'proj-test-1',
    activeSkill: 'billboard',
    revision: 0,
    mediaAssets: [
      {
        id: 'asset-1',
        name: 'sample.mp4',
        width: 1280,
        height: 720,
        durationSec: 10,
        mimeType: 'video/mp4',
      },
    ],
    billboard: createDefaultBillboardConfig(),
    animationTracks: [],
    graphicLayers: [],
  };
}

describe('CommandLayer & NativeCapabilities', () => {
  it('executes typed MCP-ready project commands deterministically', () => {
    let project = makeProject();

    const inspect = executeProjectCommand(project, { type: 'inspect_project' });
    expect(inspect.ok).toBe(true);

    const setTypo = executeProjectCommand(project, {
      type: 'set_typography',
      layerId: DEFAULT_TEXT_LAYER_ID,
      content: 'REELIC',
      color: '#FFFFFF',
    });
    expect(setTypo.ok).toBe(true);
    expect(setTypo.project.revision).toBe(1);
    project = setTypo.project;

    const anim = executeProjectCommand(project, {
      type: 'apply_animation',
      layerId: DEFAULT_TEXT_LAYER_ID,
      presetId: 'elastic-pop',
      enabled: true,
      durationSec: 0.9,
    });
    expect(anim.ok).toBe(true);
    expect(anim.project.revision).toBe(2);

    const audit = executeProjectCommand(anim.project, { type: 'audit_composition' });
    expect(audit.ok).toBe(true);
  });

  it('rejects malformed commands, unknown presets, nonexistent layers, and locked layers', () => {
    const project = makeProject();
    expect(executeProjectCommand(project, { type: 'shell_exec', cmd: 'rm -rf /' }).ok).toBe(false);
    expect(
      executeProjectCommand(project, {
        type: 'apply_animation',
        layerId: DEFAULT_TEXT_LAYER_ID,
        presetId: 'not-a-real-preset',
      }).ok
    ).toBe(false);
    expect(
      executeProjectCommand(project, {
        type: 'set_typography',
        layerId: 'nonexistent-layer',
        content: 'X',
      }).ok
    ).toBe(false);

    const lockedProject: ReelicProject = {
      ...project,
      billboard: {
        ...project.billboard,
        layers: project.billboard.layers.map((l) =>
          l.id === DEFAULT_TEXT_LAYER_ID && l.type === 'text' ? { ...l, locked: true } : l
        ),
      },
    };
    expect(
      executeProjectCommand(lockedProject, {
        type: 'set_typography',
        layerId: DEFAULT_TEXT_LAYER_ID,
        content: 'BLOCKED',
      }).ok
    ).toBe(false);
  });

  it('validates local output paths against traversal and shell injection', () => {
    expect(isSafeLocalOutputPath('/home/user/output.mp4')).toBe(true);
    expect(isSafeLocalOutputPath('../escape.mp4')).toBe(false);
    expect(isSafeLocalOutputPath('/tmp/a;rm -rf.mp4')).toBe(false);
    expect(isSafeLocalOutputPath('/tmp/script.sh')).toBe(false);
  });
});
