// Public assets use Vite's base path so these URLs also work in subdirectory builds.
// Keep original filenames here; components use the semantic keys below.
const asset = path => `${import.meta.env.BASE_URL}assets/${path}`

export const ASSETS = {
  shared: {
    branding: {
      hello: asset('shared/icons/header/hello.svg'),
      dunia: asset('shared/icons/header/dunia.svg'),
      helloInitial: asset('shared/icons/navigation/h.svg'),
      duniaInitial: asset('shared/icons/navigation/d.svg'),
    },
    backgrounds: {
      grid: asset('shared/backgrounds/bg_grid.png'),
      greenhouse: asset('shared/icons/homepage/hp_bg.png'),
    },
    characters: {
      platformer: {
        idle: asset('shared/characters/platformer/default.png'),
        left: {
          frame1: asset('shared/characters/platformer/L1.png'),
          frame2: asset('shared/characters/platformer/L2.png'),
          frame3: asset('shared/characters/platformer/L3.png'),
          frame4: asset('shared/characters/platformer/L4.png'),
          frame6: asset('shared/characters/platformer/L6.png'),
          frame7: asset('shared/characters/platformer/L7.png'),
          frame8: asset('shared/characters/platformer/L8.png'),
          frame9: asset('shared/characters/platformer/L9.png'),
        },
        right: {
          frame1: asset('shared/characters/platformer/R1.png'),
          frame2: asset('shared/characters/platformer/R2.png'),
          frame3: asset('shared/characters/platformer/R3.png'),
          frame4: asset('shared/characters/platformer/R4.png'),
          frame5: asset('shared/characters/platformer/R5.png'),
          frame6: asset('shared/characters/platformer/R6.png'),
          frame7: asset('shared/characters/platformer/R7.png'),
          frame8: asset('shared/characters/platformer/R8.png'),
          frame9: asset('shared/characters/platformer/R9.png'),
        },
      },
      avatarTalk: {
        front: asset('shared/characters/avatar/talk/front_talk.png'),
        frontLeft: asset('shared/characters/avatar/talk/front_left_talk.png'),
        frontRight: asset('shared/characters/avatar/talk/front_right_talk.png'),
        left: asset('shared/characters/avatar/talk/left_talk.png'),
        right: asset('shared/characters/avatar/talk/right_talk.png'),
      },
      avatarWalk: {
        front: asset('shared/characters/avatar/walk/generated/front.png'),
        frontLeft: asset('shared/characters/avatar/walk/generated/frontLeft.png'),
        frontRight: asset('shared/characters/avatar/walk/generated/frontRight.png'),
        back: asset('shared/characters/avatar/walk/generated/back.png'),
        backLeft: asset('shared/characters/avatar/walk/generated/backLeft.png'),
        backRight: asset('shared/characters/avatar/walk/generated/backRight.png'),
        left: asset('shared/characters/avatar/walk/generated/left.png'),
        right: asset('shared/characters/avatar/walk/generated/right.png'),
      },
      avatar: {
        front: asset('shared/characters/avatar/front.png'),
        frontLeft: asset('shared/characters/avatar/front_left.png'),
        frontRight: asset('shared/characters/avatar/front_right.png'),
        back: asset('shared/characters/avatar/back.png'),
        backLeft: asset('shared/characters/avatar/back_left.png'),
        backRight: asset('shared/characters/avatar/back_right.png'),
        left: asset('shared/characters/avatar/left.png'),
        right: asset('shared/characters/avatar/right.png'),
      },
    },
    fonts: {
      ubuntuCondensed: { regular: asset('shared/fonts/ubuntu-condensed/UbuntuCondensed-Regular.ttf') },
      ubuntuMono: {
        regular: asset('shared/fonts/ubuntu-mono/UbuntuMono-Regular.ttf'),
        bold: asset('shared/fonts/ubuntu-mono/UbuntuMono-Bold.ttf'),
        boldItalic: asset('shared/fonts/ubuntu-mono/UbuntuMono-BoldItalic.ttf'),
      },
      ubuntu: {
        light: asset('shared/fonts/ubuntu/Ubuntu-Light.ttf'),
        lightItalic: asset('shared/fonts/ubuntu/Ubuntu-LightItalic.ttf'),
        regular: asset('shared/fonts/ubuntu/Ubuntu-Regular.ttf'),
        italic: asset('shared/fonts/ubuntu/Ubuntu-Italic.ttf'),
        medium: asset('shared/fonts/ubuntu/Ubuntu-Medium.ttf'),
        mediumItalic: asset('shared/fonts/ubuntu/Ubuntu-MediumItalic.ttf'),
        bold: asset('shared/fonts/ubuntu/Ubuntu-Bold.ttf'),
        boldItalic: asset('shared/fonts/ubuntu/Ubuntu-BoldItalic.ttf'),
      },
    },
    icons: {
      navigation: {
        home: asset('shared/icons/navigation/home.svg'),
        achievements: asset('shared/icons/navigation/achievement.svg'),
        settings: asset('shared/icons/navigation/settings.svg'),
        feedback: asset('shared/icons/navigation/feedback.png'),
        feedbackPointer: asset('shared/icons/misc/arrow_pointer.png'),
        skills: asset('shared/icons/navigation/skills.svg'),
        assistant: asset('shared/icons/navigation/bot_black.svg'),
        arrowSideLight: asset('shared/icons/navigation/arrow_side_light.svg'),
        arrowUpDark: asset('shared/icons/navigation/arrow_up_dark.svg'),
      },
      homepage: {
        activities: asset('shared/icons/homepage/activities.svg'),
        arrow: asset('shared/icons/homepage/arrow.svg'),
        book: asset('shared/icons/homepage/book.svg'),
        assistant: asset('shared/icons/homepage/bot_blue.svg'),
        code: asset('shared/icons/homepage/code.svg'),
        pointer: asset('shared/icons/homepage/pointer.svg'),
        star: asset('shared/icons/homepage/star.svg'),
        world1: asset('shared/icons/homepage/world_1.svg'),
      },
      skills: {
        menu: asset('shared/icons/sidebar/skills.svg'),
        inputOutput: asset('shared/icons/sidebar/intro_output.svg'),
        variables: asset('shared/icons/sidebar/variables.svg'),
        typeCastings: asset('shared/icons/sidebar/math_operators.svg'),
        mathStrings: asset('shared/icons/sidebar/math_strings.svg'),
        boolean: asset('shared/icons/sidebar/bolean.svg'),
        conditionals: asset('shared/icons/sidebar/if_else.svg'),
        loops: asset('shared/icons/sidebar/loop.svg'),
        arrays: asset('shared/icons/sidebar/array.svg'),
        oopBasics: asset('shared/icons/sidebar/oop_basics.svg'),
        constructors: asset('shared/icons/sidebar/constructors.svg'),
        encapsulation: asset('shared/icons/sidebar/encapsulation.svg'),
        inheritance: asset('shared/icons/sidebar/inheritance.svg'),
      },
      progress: {
        completed: asset('shared/icons/sidebar/completed.svg'),
        locked: asset('shared/icons/sidebar/lock.svg'),
        incomplete: asset('shared/icons/sidebar/incomplete.svg'),
      },
      worlds: {
        world1: asset('shared/icons/sidebar/world_1.svg'),
        world2: asset('shared/icons/sidebar/world_2.svg'),
        world3: asset('shared/icons/sidebar/world_3.svg'),
      },
      worldCharacters: {
        speaker: asset('shared/icons/navigation/nav_bottom/w1_speaker.svg'),
        robot: asset('shared/icons/navigation/nav_bottom/w2_robot.svg'),
        cat: asset('shared/icons/navigation/nav_bottom/w3_cat.svg'),
      },
    },
    ui: {
      worldsCollapsed: asset('shared/ui/worlds-collapsed.svg'),
      worldsExpanded: asset('shared/ui/worlds-expanded.svg'),
      profile: asset('shared/ui/profile.png'),
    },
  },
  worlds: {
    world2: {
      level6: {
        phase1: {
          board: asset('worlds/world-2/level-6/phase-1/isometric_board_new.png'),
          arrow: asset('worlds/world-2/level-6/phase-1/arrow_magenta_transparent_908x1276.png'),
          cars: Object.fromEntries(['orange', 'white', 'red', 'green', 'purple', 'pink', 'blue', 'yellow'].map(colour => [colour,
            Object.fromEntries(['left', 'right'].map(direction => [direction, asset(`worlds/world-2/level-6/phase-1/car/car_${colour}_${direction}.png`)])),
          ])),
        },
      },
    },
    shared: {
      progressDot: asset('worlds/world-shared/greendot.svg'),
    },
    world1: {
      level4: {
        phase2: {
          coin: asset('worlds/world-1/level-4/phase-2/coin.png'),
        },
      },
      level3: {
        phase1: {
          background: asset('worlds/world-1/level-3/phase-1/l3_p1_bg.png'),
          tile: asset('worlds/world-1/level-3/phase-1/tile_blue.png'),
          thirdTile: asset('worlds/world-1/level-3/phase-1/tile_1third_blue.svg'),
          twoThirdTile: asset('worlds/world-1/level-3/phase-1/tile_2third_blue.svg'),
          redTile: asset('worlds/world-1/level-3/phase-1/tile_red.png'),
          reject: asset('worlds/world-1/level-3/phase-1/reject.png'),
          glow: asset('worlds/world-1/level-3/phase-1/glowball.png'),
          numbers: {
            0: asset('worlds/world-1/level-3/phase-1/number_0.svg'),
            1: asset('worlds/world-1/level-3/phase-1/number_1.svg'),
            2: asset('worlds/world-1/level-3/phase-1/number_2.svg'),
            3: asset('worlds/world-1/level-3/phase-1/number_3.svg'),
            4: asset('worlds/world-1/level-3/phase-1/number_4.svg'),
            5: asset('worlds/world-1/level-3/phase-1/number_5.svg'),
            6: asset('worlds/world-1/level-3/phase-1/number_6.svg'),
            7: asset('worlds/world-1/level-3/phase-1/number_7.svg'),
            8: asset('worlds/world-1/level-3/phase-1/number_8.svg'),
            9: asset('worlds/world-1/level-3/phase-1/number_9.svg'),
            dot: asset('worlds/world-1/level-3/phase-1/decimal_dot_tile.svg'),
          },
        },
        phase2: {
          heartFull: asset('worlds/world-1/level-3/phase-2/heart_full.svg'),
          heartEmpty: asset('worlds/world-1/level-3/phase-2/heart_empty.svg'),
        },
      },
      level2: {
        shared: {
          sky: asset('worlds/world-1/level-2/shared/sky.png'),
          platformTile: asset('worlds/world-1/level-2/shared/lselect_level.png'),
        },
        phase1: {
          board: asset('worlds/world-1/level-2/phase-1/board.png'),
          pieces: {
            circle: asset('worlds/world-1/level-2/phase-1/board_circle.png'),
            halfCircle: asset('worlds/world-1/level-2/phase-1/board_half.png'),
            square: asset('worlds/world-1/level-2/phase-1/board_square.png'),
            triangle: asset('worlds/world-1/level-2/phase-1/board_tri.png'),
          },
        },
      },
    },
  },
}
