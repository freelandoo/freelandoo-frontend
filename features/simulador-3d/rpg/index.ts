// Design system RPG do Simulador (trilha B). Uma identidade só para HUD,
// menus, painéis e modais da tela de jogo.
export { RPG, GOLD_GRAD, GOLD_FILL, PANEL_GRAD, SEVERITY_COLOR, DUR, type Severity } from "./tokens"
export { GameIcon, PLACE_ICONS, RpgDefs, type IconName } from "./GameIcon"
export { RpgRoot, GoldenFrame, GamePanel, GameModal, GameDrawer, CloseButton, OrnateRule, rpgCss } from "./frame"
export { GameButton, XPBar, AttributeBar, LevelEmblem, AnimatedResourceCounter, type ButtonState } from "./controls"
export { GameFeedbackEngine, feedback, onFeedback, motionMs, type FeedbackKind } from "./feedback"
