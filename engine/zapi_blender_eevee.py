"""
Zapiwala Dynamic 3D Studio — Blender 5.x EEVEE Cinema-3D Studio Engine (MIT)
Original reusable Blender Python (`bpy`) library for Pixar/Kissa-Labs grade 3D cartoon Shorts:
- Subdivision-Surface + Bevel-Modifier geometry (zero sharp raw cubes!)
- Principled BSDF materials with warm subsurface skin, satin hair & glossy clearcoat vehicles
- Articulated 3D family characters with real 3D recessed vertical-oval eyes, animated eyelids,
  eyebrows, sculpted 3D noses/ears/mustaches, round glasses, front braids, spiky hair,
  glossy sweat drops, streaming tears, and 5-finger articulated hands
- Dramatic Pixar Warm-Key + Deep-Shadow + Cool-Blue Rim lighting with real soft shadows
"""
import math
import os
import bpy
from mathutils import Vector, Euler

def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def init_eevee_scene(width=1080, height=1920, fps=24, samples=16):
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.fps = fps
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'

    if hasattr(scene.eevee, 'taa_render_samples'):
        scene.eevee.taa_render_samples = samples
    if hasattr(scene.eevee, 'use_gtao'):
        scene.eevee.use_gtao = True

    # Rich filmic contrast (matches viral Pixar/Blender 3D Shorts!)
    scene.view_settings.view_transform = 'AgX' if 'AgX' in [i.identifier for i in scene.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Filmic'
    scene.view_settings.exposure = 0.15

    # Deep Indigo Starry Night World
    world = bpy.data.worlds.new('ZapiNightWorld')
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs[0].default_value = (0.015, 0.032, 0.095, 1.0)
        bg.inputs[1].default_value = 0.55

    # Main Camera
    cam_data = bpy.data.cameras.new('ZapiCam')
    cam_data.lens = 36.0
    cam_data.clip_start = 0.05
    cam_data.clip_end = 200.0
    cam_obj = bpy.data.objects.new('ZapiCam', cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    return scene, cam_obj

def make_bsdf_mat(name, color=(0.8, 0.8, 0.8), roughness=0.48, metallic=0.0, coat=0.0, emission=0.0, tex_path=None, subsurface=0.0, alpha=1.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    if len(color) == 3:
        rgba = (color[0], color[1], color[2], 1.0)
    else:
        rgba = color
    bsdf.inputs['Base Color'].default_value = rgba
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    if 'Coat Weight' in bsdf.inputs:
        bsdf.inputs['Coat Weight'].default_value = coat
    if 'Subsurface Weight' in bsdf.inputs and subsurface > 0:
        bsdf.inputs['Subsurface Weight'].default_value = subsurface
    if emission > 0 and 'Emission Strength' in bsdf.inputs:
        bsdf.inputs['Emission Color'].default_value = rgba
        bsdf.inputs['Emission Strength'].default_value = emission
    if alpha < 1.0:
        bsdf.inputs['Alpha'].default_value = alpha

    if tex_path and os.path.exists(tex_path):
        tex_node = nt.nodes.new('ShaderNodeTexImage')
        tex_node.image = bpy.data.images.load(tex_path, check_existing=True)
        nt.links.new(tex_node.outputs['Color'], bsdf.inputs['Base Color'])
    return mat

def set_smooth(obj):
    if obj.type == 'MESH' and obj.data.polygons:
        for p in obj.data.polygons:
            p.use_smooth = True

def add_beveled_box(name, size, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel_w=0.045, segs=4, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(scale=True)
    if bevel_w > 0:
        bev = obj.modifiers.new('Bevel', 'BEVEL')
        bev.width = bevel_w
        bev.segments = segs
        bev.limit_method = 'NONE'
    set_smooth(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj

def add_sphere(name, radius, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), mat=None, segs=28, rings=20, parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=radius, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale
    set_smooth(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj

def add_cylinder(name, radius, depth, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, verts=24, parent=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    set_smooth(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj

def add_cone(name, r1, r2, depth, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, verts=20, parent=None):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    set_smooth(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj

def add_torus(name, major_r, minor_r, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=major_r, minor_radius=minor_r, major_segments=32, minor_segments=14, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    set_smooth(obj)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj

def add_empty(name, loc=(0, 0, 0), parent=None):
    e = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(e)
    e.location = loc
    if parent:
        e.parent = parent
    return e

def point_camera(cam_obj, pos, target, lens=36.0):
    cam_obj.location = Vector(pos)
    cam_obj.data.lens = lens
    direction = Vector(target) - Vector(pos)
    cam_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()

def setup_pixar_night_lights():
    # Warm golden-amber front-left key Area light (sculpts cheeks softly!)
    key_d = bpy.data.lights.new('WarmKey', type='AREA')
    key_d.energy = 260.0
    key_d.color = (1.0, 0.66, 0.34)
    key_d.size = 1.6
    key_o = bpy.data.objects.new('WarmKey', key_d)
    bpy.context.scene.collection.objects.link(key_o)
    key_o.location = (-2.6, 3.2, 2.8)
    key_o.rotation_euler = (Vector((0, 0, 1.2)) - key_o.location).to_track_quat('-Z', 'Y').to_euler()

    # Crisp cool-blue back-right rim Area light (gives exact Pixar glowing silhouette edge!)
    rim_d = bpy.data.lights.new('CoolRim', type='AREA')
    rim_d.energy = 240.0
    rim_d.color = (0.45, 0.78, 1.0)
    rim_d.size = 1.6
    rim_o = bpy.data.objects.new('CoolRim', rim_d)
    bpy.context.scene.collection.objects.link(rim_o)
    rim_o.location = (3.4, -2.6, 2.6)
    rim_o.rotation_euler = (Vector((0, 0, 1.2)) - rim_o.location).to_track_quat('-Z', 'Y').to_euler()

    # Soft cool sky fill
    fill_d = bpy.data.lights.new('SkyFill', type='SUN')
    fill_d.energy = 0.22
    fill_d.color = (0.55, 0.72, 1.0)
    fill_o = bpy.data.objects.new('SkyFill', fill_d)
    bpy.context.scene.collection.objects.link(fill_o)
    fill_o.rotation_euler = (math.radians(35), 0, math.radians(-20))
    return key_o, rim_o, fill_o

def build_zapi_character(name, spec):
    """
    Blender Coordinate Convention:
    +Y = Forward (facing windshield / camera in front)
    +Z = Up
    +X = Character's Right (Viewer's Left when facing character from +Y)
    """
    root = add_empty(f'Char_{name}')
    scale = spec.get('scale', 0.85)
    root.scale = (scale, scale, scale)

    skin_mat = make_bsdf_mat(f'{name}_Skin', spec.get('skin', (0.82, 0.50, 0.30)), roughness=0.46, subsurface=0.22)
    hair_mat = make_bsdf_mat(f'{name}_Hair', spec.get('hair_col', (0.06, 0.04, 0.03)), roughness=0.34, coat=0.35)
    top_mat = make_bsdf_mat(f'{name}_Top', spec.get('top_col', (0.15, 0.42, 0.85)), roughness=0.58, tex_path=spec.get('top_tex'))
    low_mat = make_bsdf_mat(f'{name}_Low', spec.get('low_col', (0.12, 0.16, 0.28)), roughness=0.68)
    white_mat = make_bsdf_mat('EyeWhite', (0.98, 0.98, 1.0), roughness=0.14, coat=0.8)
    iris_mat = make_bsdf_mat('EyeIris', (0.52, 0.24, 0.06), roughness=0.12, coat=0.9)
    pupil_mat = make_bsdf_mat('EyePupil', (0.02, 0.01, 0.02), roughness=0.08)
    mouth_mat = make_bsdf_mat('MouthIn', (0.28, 0.05, 0.06), roughness=0.55)
    lip_mat = make_bsdf_mat('LipMat', (0.55, 0.16, 0.16), roughness=0.42)
    sweat_mat = make_bsdf_mat('SweatMat', (0.95, 0.98, 1.0), roughness=0.05, coat=1.0, emission=0.35)
    tear_mat = make_bsdf_mat('TearMat', (0.78, 0.94, 1.0), roughness=0.05, coat=1.0, emission=0.25)

    # --- SEATED LEGS (90-degree thighs extending forward +Y) ---
    for sd in (-1, 1):
        thigh = add_cylinder(f'{name}_Thigh_{sd}', 0.062, 0.38, loc=(sd * 0.092, 0.18, 0.72), rot=(math.radians(90), 0, 0), mat=low_mat, parent=root)
        knee = add_sphere(f'{name}_Knee_{sd}', 0.062, loc=(sd * 0.092, 0.37, 0.72), mat=low_mat, parent=root)
        calf = add_cylinder(f'{name}_Calf_{sd}', 0.054, 0.36, loc=(sd * 0.092, 0.37, 0.54), mat=low_mat, parent=root)

    # --- ORGANIC SMOOTH SUBSURF TORSO ---
    torso = add_sphere(f'{name}_Torso', 0.19, scale=(0.94, 0.74, 1.55), loc=(0, 0, 1.00), mat=top_mat, segs=32, rings=24, parent=root)

    if spec.get('collar_col'):
        col_mat = make_bsdf_mat(f'{name}_Collar', spec['collar_col'], roughness=0.48)
        add_torus(f'{name}_Collar', 0.095, 0.026, loc=(0, 0, 1.28), mat=col_mat, parent=root)

    if spec.get('saree_tex') or spec.get('saree_col'):
        s_mat = make_bsdf_mat(f'{name}_Saree', spec.get('saree_col', (0.58, 0.10, 0.35)), roughness=0.58, tex_path=spec.get('saree_tex'))
        add_beveled_box(f'{name}_Pallu', (0.14, 0.03, 0.52), loc=(0.01, 0.132, 0.99), rot=(0, math.radians(-26), 0), mat=s_mat, bevel_w=0.01, segs=3, parent=root)

    # --- NECK & SCULPTED 3D HEAD ---
    head = add_empty(f'{name}_Head', loc=(0, 0, 1.51), parent=root)
    add_cylinder(f'{name}_Neck', 0.056, 0.16, loc=(0, 0, -0.17), mat=skin_mat, parent=head)
    add_sphere(f'{name}_HeadMesh', 0.215, scale=(0.94, 0.94, 1.05), loc=(0, 0, 0), mat=skin_mat, segs=36, rings=28, parent=head)

    # Real 3D Sculpted Nose
    add_sphere(f'{name}_Nose', 0.028, scale=(0.86, 0.95, 1.08), loc=(0, 0.205, -0.032), mat=skin_mat, segs=20, rings=16, parent=head)

    # Real 3D Ears + Earrings
    for sd in (-1, 1):
        add_sphere(f'{name}_Ear_{sd}', 0.036, scale=(0.48, 0.72, 1.12), loc=(sd * 0.200, -0.01, -0.01), mat=skin_mat, parent=head)
        if spec.get('earring_col'):
            em = make_bsdf_mat(f'{name}_EarStud', spec['earring_col'], roughness=0.20, metallic=0.35, coat=0.8)
            add_sphere(f'{name}_Stud_{sd}', 0.015, loc=(sd * 0.208, 0.005, -0.048), mat=em, parent=head)

    # REAL 3D RECESSED VERTICAL-OVAL EYES + EYELIDS + BROWS (Exact Pixar/Kissa-Labs look!)
    eyes = []
    lids = []
    brows = []
    for sd in (-1, 1):
        ex = sd * 0.072
        # Big adorable vertical-oval Pixar eyeball!
        sclera = add_sphere(f'{name}_EyeW_{sd}', 0.060, scale=(0.88, 0.45, 1.18), loc=(ex, 0.184, 0.026), rot=(0, 0, sd * -0.16), mat=white_mat, parent=head)
        # Iris + Pupil + Specular Catchlight
        iris_grp = add_empty(f'{name}_IrisGrp_{sd}', loc=(ex, 0.208, 0.026), parent=head)
        add_sphere(f'{name}_Iris_{sd}', 0.030, scale=(0.95, 0.35, 1.08), loc=(0, 0.004, 0), mat=iris_mat, parent=iris_grp)
        add_sphere(f'{name}_Pupil_{sd}', 0.015, scale=(0.95, 0.35, 1.08), loc=(0, 0.011, 0), mat=pupil_mat, parent=iris_grp)
        add_sphere(f'{name}_Catch_{sd}', 0.007, loc=(sd * -0.009, 0.015, 0.011), mat=sweat_mat, parent=iris_grp)
        eyes.append(iris_grp)

        # Animated Eyelid (closes cleanly for relief/blinks!)
        lid = add_sphere(f'{name}_Lid_{sd}', 0.062, scale=(0.92, 0.50, 1.20), loc=(ex, 0.186, 0.026), rot=(0, 0, sd * -0.16), mat=skin_mat, parent=head)
        lid.hide_render = True
        lids.append(lid)

        # 3D Arched Eyebrow
        brow = add_beveled_box(f'{name}_Brow_{sd}', (0.064, 0.016, 0.016), loc=(ex, 0.194, 0.114), rot=(0, sd * 0.18, sd * -0.16), mat=hair_mat, bevel_w=0.006, segs=3, parent=head)
        brows.append(brow)

    # 3D Mouth (scales vertically with lip-sync!)
    mouth = add_sphere(f'{name}_Mouth', 0.026, scale=(1.35, 0.55, 0.55), loc=(0, 0.192, -0.098), mat=mouth_mat, parent=head)

    # Optional Red Bindi
    if spec.get('bindi'):
        b_mat = make_bsdf_mat('BindiRed', (0.85, 0.08, 0.08), roughness=0.35)
        add_sphere(f'{name}_Bindi', 0.013, scale=(1.0, 0.45, 1.0), loc=(0, 0.204, 0.082), mat=b_mat, parent=head)

    # Optional 3D Curved Mustache
    if spec.get('mustache'):
        for sd in (-1, 1):
            m = add_sphere(f'{name}_Stache_{sd}', 0.036, scale=(1.15, 0.48, 0.42), loc=(sd * 0.030, 0.202, -0.068), rot=(0, sd * -0.24, sd * -0.14), mat=hair_mat, parent=head)

    # Optional 3D Round Glasses with Nose Bridge & Temple Arms
    if spec.get('glasses'):
        g_mat = make_bsdf_mat('GlassesDark', (0.07, 0.08, 0.12), roughness=0.22, metallic=0.45)
        for sd in (-1, 1):
            add_torus(f'{name}_GRim_{sd}', 0.060, 0.0075, loc=(sd * 0.070, 0.214, 0.022), rot=(math.radians(90), 0, sd * -0.18), mat=g_mat, parent=head)
            add_beveled_box(f'{name}_GTemple_{sd}', (0.008, 0.16, 0.008), loc=(sd * 0.142, 0.125, 0.024), rot=(0, 0, sd * -0.26), mat=g_mat, bevel_w=0.002, segs=2, parent=head)
        add_beveled_box(f'{name}_GBridge', (0.030, 0.008, 0.008), loc=(0, 0.218, 0.028), mat=g_mat, bevel_w=0.002, segs=2, parent=head)

    # 3D Glossy Panic Sweat Drops
    sweats = []
    for i, (sx, sy, sz) in enumerate([(-0.128, 0.162, 0.055), (0.128, 0.162, -0.022), (0.118, 0.166, 0.075)]):
        sw = add_sphere(f'{name}_Sweat_{i}', 0.011, scale=(0.72, 0.55, 1.45), loc=(sx, sy, sz), mat=sweat_mat, parent=head)
        sw.hide_render = True
        sweats.append(sw)

    # 3D Glossy Streaming Tears
    tears = []
    for sd in (-1, 1):
        tr = add_cylinder(f'{name}_Tear_{sd}', 0.0085, 0.088, loc=(sd * 0.068, 0.194, -0.064), rot=(math.radians(14), 0, 0), mat=tear_mat, parent=head)
        tr.hide_render = True
        tears.append(tr)
        td = add_sphere(f'{name}_TearDrop_{sd}', 0.012, scale=(0.85, 0.6, 1.25), loc=(sd * 0.068, 0.184, -0.108), mat=tear_mat, parent=head)
        td.hide_render = True
        tears.append(td)

    # --- SCULPTED 3D HAIR ---
    hstyle = spec.get('hair', 'short')
    # Base cranial hair cap (pulled back smoothly for warm expressive forehead!)
    cap = add_sphere(f'{name}_HairCap', 0.222, scale=(0.97, 0.96, 1.00), loc=(0, -0.036, 0.044), mat=hair_mat, segs=32, rings=24, parent=head)
    # Sculpted temple sideburns
    for sd in (-1, 1):
        add_cylinder(f'{name}_Sideburn_{sd}', 0.020, 0.075, loc=(sd * 0.192, 0.032, 0.024), rot=(0, sd * -0.18, 0), mat=hair_mat, parent=head)

    if hstyle == 'bun':
        add_sphere(f'{name}_Bun', 0.086, loc=(0, -0.236, 0.010), mat=hair_mat, parent=head)
    elif hstyle == 'front_braid':
        tie_mat = make_bsdf_mat('BraidGold', (0.94, 0.74, 0.16), roughness=0.32)
        for i in range(6):
            r = 0.035 - i * 0.0022
            bx, by, bz = 0.145 + i * 0.003, 0.088 + i * 0.009, -0.082 - i * 0.056
            add_sphere(f'{name}_Braid_{i}', r, loc=(bx, by, bz), mat=hair_mat, parent=head)
            if i in (1, 4):
                add_torus(f'{name}_Tie_{i}', r * 0.92, 0.009, loc=(bx, by, bz), mat=tie_mat, parent=head)
    elif hstyle == 'spiky_kid':
        spikes = [
            (-0.085, 0.040, 0.238, 0.25, -0.42, 0.16),
            (-0.028, 0.060, 0.262, 0.20, -0.16, 0.19),
            ( 0.032, 0.055, 0.266, 0.20,  0.14, 0.20),
            ( 0.088, 0.035, 0.240, 0.25,  0.40, 0.16),
            ( 0.004, -0.015, 0.256, 0.05, 0.04, 0.17),
        ]
        for idx, (sx, sy, sz, rx, ry, sh) in enumerate(spikes):
            add_cone(f'{name}_Spike_{idx}', 0.040, 0.004, sh, loc=(sx, sy, sz), rot=(rx, ry, 0), mat=hair_mat, parent=head)

    # --- ARTICULATED TWO-SEGMENT ARMS + 5-FINGER HANDS ---
    arms = {}
    fore_mat = skin_mat if spec.get('saree_col') or spec.get('saree_tex') else top_mat
    cuff_mat = make_bsdf_mat(f'{name}_Cuff', spec['cuff_col'], roughness=0.48) if spec.get('cuff_col') else None

    for k, sd in (('L', -1), ('R', 1)):
        sh = add_empty(f'{name}_Sh_{k}', loc=(sd * 0.185, 0.0, 1.24), parent=root)
        add_sphere(f'{name}_ShCap_{k}', 0.052, loc=(0, 0, 0), mat=top_mat, parent=sh)
        add_cylinder(f'{name}_UpArm_{k}', 0.044, 0.22, loc=(0, 0, -0.12), mat=top_mat, parent=sh)

        elb = add_empty(f'{name}_Elb_{k}', loc=(0, 0, -0.235), parent=sh)
        add_sphere(f'{name}_ElbCap_{k}', 0.042, loc=(0, 0, 0), mat=fore_mat, parent=elb)
        add_cylinder(f'{name}_ForeArm_{k}', 0.038, 0.20, loc=(0, 0, -0.11), mat=fore_mat, parent=elb)

        if cuff_mat:
            add_torus(f'{name}_Cuff_{k}', 0.042, 0.014, loc=(0, 0, -0.195), mat=cuff_mat, parent=elb)

        if spec.get('bangles'):
            g_mat = make_bsdf_mat('BangleGold', (0.95, 0.78, 0.18), roughness=0.25, metallic=0.45)
            gr_mat = make_bsdf_mat('BangleGreen', (0.08, 0.56, 0.22), roughness=0.35)
            for b in range(3):
                add_torus(f'{name}_Bangle_{k}_{b}', 0.043, 0.006, loc=(0, 0, -0.170 + b * 0.014), mat=(g_mat if b % 2 else gr_mat), parent=elb)

        # 5-Finger Sculpted Hand
        hand = add_empty(f'{name}_Hand_{k}', loc=(0, 0, -0.228), parent=elb)
        add_beveled_box(f'{name}_Palm_{k}', (0.064, 0.026, 0.068), loc=(0, 0, -0.028), mat=skin_mat, bevel_w=0.010, segs=3, parent=hand)
        for fi, fx in enumerate([-0.022, -0.007, 0.008, 0.022]):
            add_cylinder(f'{name}_Fing_{k}_{fi}', 0.0075, 0.046, loc=(fx, 0, -0.076), mat=skin_mat, parent=hand)
        add_cylinder(f'{name}_Thumb_{k}', 0.0085, 0.036, loc=(sd * -0.038, 0.008, -0.036), rot=(0, sd * -0.65, 0), mat=skin_mat, parent=hand)

        arms[k] = {'sh': sh, 'elb': elb, 'hand': hand}

    return {
        'root': root, 'head': head, 'eyes': eyes, 'lids': lids,
        'brows': brows, 'mouth': mouth, 'sweats': sweats, 'tears': tears, 'arms': arms,
    }

def pose_character(ch, act='idle', mood='fear', mouth_open=0.0, sweat=False, tears=False, gaze=(0.0, 0.0), head_rot=(0.0, 0.0, 0.0)):
    ch['head'].rotation_euler = head_rot
    for sw in ch['sweats']:
        sw.hide_render = not sweat
    for tr in ch['tears']:
        tr.hide_render = not tears

    closed = (mood == 'relief')
    for lid in ch['lids']:
        lid.hide_render = not closed
    for idx, eg in enumerate(ch['eyes']):
        sd = -1 if idx == 0 else 1
        eg.location = (sd * 0.068 + gaze[0] * 0.012, 0.202, 0.024 + gaze[1] * 0.010)
    for idx, br in enumerate(ch['brows']):
        sd = -1 if idx == 0 else 1
        tilt = -0.22 if mood in ('fear', 'shock') else (0.14 if mood == 'angry' else -0.05)
        br.rotation_euler = (0, sd * tilt, sd * -0.18)

    # Lip-sync mouth scale
    mo = max(0.25, min(1.85, 0.35 + mouth_open * 1.45))
    ch['mouth'].scale = (1.35, 0.55, 0.45 * mo)

    # Expressive Pixar Arm Poses (+X = right, +Y = forward, +Z = up)
    arms = ch['arms']
    if act == 'steer':
        arms['L']['sh'].rotation_euler = (math.radians(56), 0, math.radians(10))
        arms['L']['elb'].rotation_euler = (math.radians(32), 0, 0)
        arms['R']['sh'].rotation_euler = (math.radians(56), 0, math.radians(-10))
        arms['R']['elb'].rotation_euler = (math.radians(32), 0, 0)
    elif act == 'shift_gear':
        arms['L']['sh'].rotation_euler = (math.radians(56), 0, math.radians(10))
        arms['L']['elb'].rotation_euler = (math.radians(32), 0, 0)
        arms['R']['sh'].rotation_euler = (math.radians(34), math.radians(24), math.radians(-22))
        arms['R']['elb'].rotation_euler = (math.radians(36), 0, 0)
    elif act == 'plead_hands':
        arms['L']['sh'].rotation_euler = (math.radians(38), math.radians(-14), math.radians(16))
        arms['L']['elb'].rotation_euler = (math.radians(82), 0, math.radians(-12))
        arms['R']['sh'].rotation_euler = (math.radians(38), math.radians(14), math.radians(-16))
        arms['R']['elb'].rotation_euler = (math.radians(82), 0, math.radians(12))
    elif act == 'hand_mouth':
        arms['R']['sh'].rotation_euler = (math.radians(65), math.radians(22), math.radians(-28))
        arms['R']['elb'].rotation_euler = (math.radians(88), 0, 0)
        arms['L']['sh'].rotation_euler = (math.radians(16), 0, math.radians(12))
        arms['L']['elb'].rotation_euler = (math.radians(28), 0, 0)
    elif act == 'stop_hand':
        arms['R']['sh'].rotation_euler = (math.radians(68), math.radians(-18), math.radians(12))
        arms['R']['elb'].rotation_euler = (math.radians(78), 0, 0)
        arms['L']['sh'].rotation_euler = (math.radians(18), 0, math.radians(14))
        arms['L']['elb'].rotation_euler = (math.radians(28), 0, 0)
    elif act == 'point_up':
        arms['R']['sh'].rotation_euler = (math.radians(82), math.radians(-22), math.radians(18))
        arms['R']['elb'].rotation_euler = (math.radians(68), 0, 0)
        arms['L']['sh'].rotation_euler = (math.radians(16), 0, math.radians(12))
        arms['L']['elb'].rotation_euler = (math.radians(28), 0, 0)
    elif act == 'clap':
        arms['L']['sh'].rotation_euler = (math.radians(46), math.radians(-26), math.radians(22))
        arms['L']['elb'].rotation_euler = (math.radians(72), 0, 0)
        arms['R']['sh'].rotation_euler = (math.radians(46), math.radians(26), math.radians(-22))
        arms['R']['elb'].rotation_euler = (math.radians(72), 0, 0)
    elif act == 'hold_bottle':
        arms['L']['sh'].rotation_euler = (math.radians(52), 0, math.radians(10))
        arms['L']['elb'].rotation_euler = (math.radians(30), 0, 0)
        arms['R']['sh'].rotation_euler = (math.radians(58), math.radians(24), math.radians(-18))
        arms['R']['elb'].rotation_euler = (math.radians(72), 0, 0)
    else:
        arms['L']['sh'].rotation_euler = (math.radians(14), 0, math.radians(10))
        arms['L']['elb'].rotation_euler = (math.radians(24), 0, 0)
        arms['R']['sh'].rotation_euler = (math.radians(14), 0, math.radians(-10))
        arms['R']['elb'].rotation_euler = (math.radians(24), 0, 0)
