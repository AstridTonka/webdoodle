// Editor-only chrome: containers are violet, their columns are teal.
export const canvasLayoutCSS = `
:root{--editor-ui-scale:1;--editor-label-size:calc(13px * var(--editor-ui-scale));--editor-control-height:calc(30px * var(--editor-ui-scale))}
.container-editor-bar{position:relative;z-index:21;display:flex;align-items:center;justify-content:space-between;gap:8px;flex:none;min-width:0;margin-bottom:8px;padding:4px;background:#f0edfc;border:1px solid #b8aceb;border-radius:6px;line-height:1.3}
.site-root .container-editor-bar>.element-handle{position:static;display:flex!important;align-items:center;min-width:0;max-width:100%;min-height:var(--editor-control-height);padding:4px 9px;border-radius:4px;font:600 var(--editor-label-size)/1.3 system-ui;box-shadow:none;overflow:hidden}
.container-editor-bar>.element-handle span{font:inherit;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.site-root .container-editor-bar>:is(.grid-add-area,.flex-add-column){position:static;flex:none;align-self:auto;min-height:var(--editor-control-height);margin:0;padding:4px 9px;border:0;border-radius:4px;background:#7764df;color:#fff;font:600 var(--editor-label-size)/1.3 system-ui;white-space:nowrap}
.site-root .layout-cell{outline-color:#59a8a0}
.site-root .layout-cell.is-active-cell{outline:3px solid #087f76;outline-offset:-3px;box-shadow:inset 0 0 0 3px #087f76;background-color:#087f7614}
.site-root .layout-cell.is-active-cell:after{content:'';position:absolute;inset:0;z-index:2;background:#12a99a12;pointer-events:none;border-radius:inherit}
.site-root .layout-cell.is-drop-cell{outline:3px solid #087f76;background-color:#12a99a22}
.site-root .grid-area-toolbar button{background:#147d74;color:#fff;font:600 var(--editor-label-size)/1.3 system-ui;min-height:var(--editor-control-height);padding:4px 8px}
.site-root .is-active-cell>.grid-area-toolbar button{background:#075c55;box-shadow:inset 0 0 0 1px #ffffff80}
.site-root .grid-area-toolbar{right:auto;max-width:calc(100% - 32px);opacity:0;pointer-events:none}
.site-root .grid-area-toolbar button{flex:initial;max-width:100%}
.site-root .layout-cell:hover>.grid-area-toolbar,.site-root .is-active-cell>.grid-area-toolbar,.site-root .grid-area-toolbar:focus-within{opacity:1;pointer-events:auto}
.site-root .layout-cell:has(.editable-element.is-selected,[contenteditable])>.grid-area-toolbar{visibility:hidden;pointer-events:none}
.site-root .layout-grid>.layout-cell>.empty-cell{flex:1;min-height:0;padding:4px}
.site-root .grid-area-resize{--grid-resize-color:#147d74;--grid-resize-size:calc(24px * var(--editor-ui-scale));font-size:var(--editor-label-size);border:0;border-radius:0;box-shadow:none;outline:none}
.site-root .grid-area-resize:focus-visible{outline:none}
.site-root .grid-area-resize:focus-visible>.grid-area-resize-icon{outline:2px solid var(--grid-resize-color);outline-offset:1px}
.is-grid-dragging .grid-area-resize:focus-visible>.grid-area-resize-icon{outline:none}
.site-root :is(.grid-area-resize,[data-grid-move],.container-divider,.element-resize-handle){touch-action:none}
.is-grid-dragging .inline-text-toolbar{visibility:hidden;pointer-events:none}
.is-palette-dragging :is(.grid-area-toolbar,.grid-area-resize,.grid-area-size,.flex-cell-select,.inline-text-toolbar,.element-handle,.element-resize-handle){visibility:hidden;pointer-events:none}
.site-root .is-active-cell>.grid-area-size{color:#075c55;font:600 calc(12px * var(--editor-ui-scale))/1.3 system-ui;right:calc(29px * var(--editor-ui-scale))}
.site-root .empty-cell{color:#246f69;font:var(--editor-label-size)/1.5 system-ui}
.site-root .element-handle,.inline-text-toolbar,.editor-drag-feedback,.section-badge{font-size:var(--editor-label-size)}
.site-root .element-handle span{font-size:inherit}
.inline-text-toolbar [data-element-action-label]{font-weight:650}
.inline-text-toolbar[data-selection-kind=cell]{border-color:#147d74}
.inline-text-toolbar[data-selection-kind=cell] [data-element-action-label]{color:#075c55}
`;
