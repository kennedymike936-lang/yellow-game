/*:
 * @plugindesc 1.4 新手训练器。支持 RPG Maker MZ 版。
 * @author kennedymike936-lang + Codex
 *
 * @help
 * Hotkeys:
 * F1 / Insert: show or hide panel
 * F2 / Numpad1: walk and swim speed ×1.5
 * F3 / Numpad2: walk and swim speed ×2
 * F4 / Numpad3: one-hit kill
 * F5 / Numpad4: ATK/MAT x2
 * F6 / Numpad5: equipped weapon/armor no durability loss
 * F7 / Numpad6: infinite HP
 * F8 / Numpad7: Mingdao Siming, keep at least 1 HP
 * F9 / Numpad8: fast dialogue with automatic advance for ordinary text
 * F10 / Numpad9: add 999999 gold once
 * F11: prevent pit falls
 * F12 / Numpad0: recommended easy mode
 */
(function() {
    'use strict';

    var NAME = 'KNG_SimpleCheatPanel';
    var STORAGE_KEY = NAME + '_state_v1';
    var DIALOGUE_ADVANCE_FRAMES = 16;
    var MAX_DIALOGUE_GAP_FRAMES = 12;
    var FALL_COMMON_EVENTS = {
        131: true,
        133: true,
        135: true,
        350: true
    };
    var state = {
        visible: true,
        speed: 0,
        oneHit: false,
        atk2: false,
        noWear: false,
        infiniteHp: false,
        oneHp: false,
        storyFast: false,
        antiFall: false,
        unlimitedBag: false
    };
    var panel = null;
    var expandButton = null;
    var panelStyle = null;
    var itemDialog = null;
    var achievementPanel = null;
    var pendingFlash = '';
    var flashTimer = 0;
    var mingdaoAchievementTimer = null;
    var lastMingdaoAchievementAt = 0;

    function safeLoad() {
        try {
            if (window.localStorage) window.localStorage.removeItem(STORAGE_KEY);
        } catch (e) {}
    }

    function safeSave() {
        try {
            if (window.localStorage) window.localStorage.removeItem(STORAGE_KEY);
        } catch (e) {}
    }

    function isActorUnit(battler) {
        return battler && typeof battler.isActor === 'function' && battler.isActor();
    }

    function isEnemyUnit(battler) {
        return battler && typeof battler.isEnemy === 'function' && battler.isEnemy();
    }

    function partyMembers() {
        try {
            if (!$gameParty) return [];
            if (typeof $gameParty.battleMembers === 'function') return $gameParty.battleMembers();
            if (typeof $gameParty.members === 'function') return $gameParty.members();
        } catch (e) {}
        return [];
    }

    function healParty() {
        partyMembers().forEach(function(actor) {
            if (!actor) return;
            if (state.infiniteHp && actor.hp < actor.mhp) actor.setHp(actor.mhp);
            if (state.oneHp && actor.hp <= 0) actor.setHp(1);
        });
    }

    function allKnownActors() {
        var list = [];
        try {
            if ($gameParty && typeof $gameParty.members === 'function') {
                list = list.concat($gameParty.members());
            }
            if ($gameParty && typeof $gameParty.battleMembers === 'function') {
                list = list.concat($gameParty.battleMembers());
            }
            if ($gameActors && $gameActors._data) {
                for (var i = 0; i < $gameActors._data.length; i++) {
                    if ($gameActors._data[i]) list.push($gameActors._data[i]);
                }
            }
        } catch (e) {}
        return list.filter(function(actor, index) {
            return actor && list.indexOf(actor) === index;
        });
    }

    function maxDurability(item) {
        if (!item) return 0;
        var max = Number(item.durMax) || 0;
        try {
            if (max <= 0 && window.DataManager && DataManager.getBaseItem) {
                var baseItem = DataManager.getBaseItem(item);
                max = Number(baseItem && baseItem.durMax) || max;
                if (max <= 0) max = Number(baseItem && baseItem.durability) || max;
            }
        } catch (e) {}
        if (max <= 0) max = Number(item.durability) || 0;
        return max;
    }

    function isEquippedItem(item) {
        if (!item) return false;
        var actors = allKnownActors();
        for (var i = 0; i < actors.length; i++) {
            var actor = actors[i];
            if (!actor || typeof actor.equips !== 'function') continue;
            var equips = actor.equips();
            for (var j = 0; j < equips.length; j++) {
                if (equips[j] === item) return true;
            }
        }
        return false;
    }

    function restoreDurability(item) {
        if (!item || !Object.prototype.hasOwnProperty.call(item, 'durability')) return;
        var max = maxDurability(item);
        if (max > 0 && Number(item.durability) >= 0 && Number(item.durability) < max) {
            item.durability = max;
        }
    }

    function protectDurabilityItem(item) {
        if (!item || !Object.prototype.hasOwnProperty.call(item, 'durability')) return;
        if (!item._kngNoWearProtected) {
            try {
                var current = Number(item.durability) || 0;
                Object.defineProperty(item, '_kngDurabilityValue', {
                    value: current,
                    writable: true,
                    configurable: true,
                    enumerable: false
                });
                Object.defineProperty(item, '_kngNoWearProtected', {
                    value: true,
                    writable: true,
                    configurable: true,
                    enumerable: false
                });
                Object.defineProperty(item, 'durability', {
                    configurable: true,
                    enumerable: true,
                    get: function() {
                        return this._kngDurabilityValue;
                    },
                    set: function(value) {
                        var next = Number(value);
                        if (!isFinite(next)) {
                            this._kngDurabilityValue = value;
                            return;
                        }
                        if (state.noWear && isEquippedItem(this) && this._kngDurabilityValue >= 0) {
                            var max = maxDurability(this);
                            var old = Number(this._kngDurabilityValue) || 0;
                            this._kngDurabilityValue = Math.max(old, next, max);
                            return;
                        }
                        this._kngDurabilityValue = next;
                    }
                });
            } catch (e) {
                return;
            }
        }
        restoreDurability(item);
    }

    function protectEquippedDurability() {
        allKnownActors().forEach(function(actor) {
            if (!actor || typeof actor.equips !== 'function') return;
            actor.equips().forEach(function(item) {
                protectDurabilityItem(item);
            });
        });
    }

    function onOff(value) {
        return value ? '已开启' : '关闭';
    }

    function speedLabel() {
        if (state.speed === 2) return '×2';
        if (state.speed === 1) return '×1.5';
        return '关闭';
    }

    function shouldBlockFallCommonEvent(commonEventId, characterId) {
        var id = Number(commonEventId);
        if (!state.antiFall || FALL_COMMON_EVENTS[id] !== true) return false;
        if (characterId === undefined || characterId === null) return true;
        return Number(characterId) <= 0;
    }

    function flash(text) {
        pendingFlash = text;
        flashTimer = 12;
        updatePanel();
    }

    function row(key, label, value, action) {
        var isToggle = value !== '';
        var active = isToggle && value !== '关闭';
        var pressed = isToggle ? ' aria-pressed="' + active + '"' : '';
        return '<button type="button" class="kng-row" data-action="' + action + '"' + pressed + '>' +
            '<kbd>' + key + '</kbd><span class="kng-label">' + label + '</span>' +
            (isToggle ? '<span class="kng-state" aria-hidden="true">' + value + '</span>' : '') +
            '</button>';
    }

    function ensurePanelStyle() {
        if (panelStyle && panelStyle.isConnected) return;
        panelStyle = document.createElement('style');
        panelStyle.id = NAME + '_style';
        panelStyle.textContent = `
            #KNG_SimpleCheatPanel_panel, #KNG_SimpleCheatPanel_expand, #KNG_SimpleCheatPanel_achievement, #KNG_SimpleCheatPanel_items {
                box-sizing: border-box;
                position: fixed;
                z-index: 2147483647;
                font: 13px/1.35 "Microsoft YaHei UI", "Microsoft YaHei", sans-serif;
                color: #f5f5f3;
                background: linear-gradient(160deg, rgba(28,30,35,.98), rgba(16,18,23,.96));
                border: 1px solid rgba(236,219,185,.22);
                border-radius: 12px;
                box-shadow: 0 8px 24px rgba(0,0,0,.42);
            }
            #KNG_SimpleCheatPanel_panel { inset: 12px auto auto 12px; width: min(310px, calc(100vw - 24px));
                max-height: calc(100vh - 24px); overflow: auto; padding: 12px; user-select: none; }
            #KNG_SimpleCheatPanel_expand { inset: 12px auto auto 12px; padding: 4px 8px;
                border-radius: 6px; color: #f4d49a; cursor: pointer; }
            #KNG_SimpleCheatPanel_expand:hover { border-color: #f4d49a; }
            #KNG_SimpleCheatPanel_expand:focus-visible { outline: 2px solid #ffdc96; outline-offset: 1px; }
            #KNG_SimpleCheatPanel_panel .kng-header { display: flex; align-items: center;
                justify-content: space-between; gap: 8px; margin: 0 0 10px; }
            #KNG_SimpleCheatPanel_panel h2 { margin: 0; font-size: 15px; font-weight: 700; }
            #KNG_SimpleCheatPanel_panel button { font: inherit; color: inherit; cursor: pointer; }
            #KNG_SimpleCheatPanel_panel button:focus-visible { outline: 2px solid #ffdc96; outline-offset: 1px; }
            #KNG_SimpleCheatPanel_panel .kng-hide { flex: none; border: 1px solid #555157;
                border-radius: 5px; background: transparent; color: #e2d9ca; padding: 2px 5px; font-size: 10px; }
            #KNG_SimpleCheatPanel_panel .kng-hide:hover { background: #3b3738; }
            #KNG_SimpleCheatPanel_panel .kng-grid { display: grid; gap: 3px; }
            #KNG_SimpleCheatPanel_panel .kng-row { display: grid; grid-template-columns: 43px minmax(0,1fr) 43px;
                align-items: center; column-gap: 8px; width: 100%; min-height: 26px; border: 1px solid transparent;
                border-radius: 6px; background: rgba(255,255,255,.045); padding: 3px 7px; text-align: left; }
            #KNG_SimpleCheatPanel_panel .kng-row:hover { background: rgba(255,255,255,.10); }
            #KNG_SimpleCheatPanel_panel kbd { font: 11px/1.3 "Consolas", monospace;
                color: #f4d49a; white-space: nowrap; }
            #KNG_SimpleCheatPanel_panel .kng-label { min-width: 0; }
            #KNG_SimpleCheatPanel_panel .kng-state { justify-self: end; color: #b7bdc7; font-size: 10px; }
            #KNG_SimpleCheatPanel_panel .kng-row[aria-pressed="true"] { background: #253831; border-color: #416050; }
            #KNG_SimpleCheatPanel_panel .kng-row[aria-pressed="true"]:hover { background: #30473e; }
            #KNG_SimpleCheatPanel_panel .kng-row[aria-pressed="true"] .kng-state { color: #b1edc9; }
            #KNG_SimpleCheatPanel_panel [data-action="gold"] { margin-top: 3px; }
            #KNG_SimpleCheatPanel_panel [data-action="recommended"] { border-color: #80663b;
                background: #44361f; color: #fff1d4; font-weight: 700; }
            #KNG_SimpleCheatPanel_panel [data-action="recommended"]:hover { background: #5a4628; }
            #KNG_SimpleCheatPanel_panel .kng-actions { display: grid; grid-template-columns: minmax(0,1fr) auto; gap: 5px; }
            #KNG_SimpleCheatPanel_panel .kng-actions .kng-row { grid-template-columns: 43px minmax(0,1fr); }
            #KNG_SimpleCheatPanel_panel [data-action="items"] { border: 1px solid #62584c; border-radius: 6px;
                background: #332e29; color: #f7e4c3; padding: 3px 7px; }
            #KNG_SimpleCheatPanel_panel [data-action="items"]:hover { background: #484036; }
            #KNG_SimpleCheatPanel_panel .kng-status { margin-top: 7px; color: #bce2d0; font-size: 11px; }
            #KNG_SimpleCheatPanel_panel .kng-credit { margin-top: 9px; padding-top: 8px;
                border-top: 1px solid rgba(236,219,185,.15); text-align: center; color: #c7c0b4;
                font-size: clamp(9px, 3vw, 10px); white-space: nowrap; }
            #KNG_SimpleCheatPanel_achievement { inset: 12px 12px auto auto; width: min(268px, calc(100vw - 24px));
                padding: 11px 13px; border-color: #947342; pointer-events: none;
                opacity: 0; transform: translateX(12px); transition: opacity 180ms ease, transform 180ms ease; }
            #KNG_SimpleCheatPanel_achievement .kng-achievement-title { color: #ffdc96; font-size: 11px; }
            #KNG_SimpleCheatPanel_achievement .kng-achievement-body { display: block; margin-top: 3px; font-size: 15px; }
            #KNG_SimpleCheatPanel_items { inset: 0; margin: auto; width: min(408px, calc(100vw - 28px));
                max-height: calc(100vh - 28px); padding: 15px; color-scheme: dark; }
            #KNG_SimpleCheatPanel_items::backdrop { background: rgba(9,10,13,.55); }
            #KNG_SimpleCheatPanel_items .kng-item-head, #KNG_SimpleCheatPanel_items .kng-item-controls {
                display: flex; justify-content: space-between; align-items: center; gap: 8px; }
            #KNG_SimpleCheatPanel_items h2 { margin: 0; font-size: 16px; }
            #KNG_SimpleCheatPanel_items form { display: grid; gap: 9px; margin-top: 11px; }
            #KNG_SimpleCheatPanel_items button, #KNG_SimpleCheatPanel_items input, #KNG_SimpleCheatPanel_items select {
                box-sizing: border-box; border: 1px solid #5b5651; background: #25262a; color: #f7f3ec;
                font: inherit; border-radius: 6px; padding: 5px 7px; }
            #KNG_SimpleCheatPanel_items button { cursor: pointer; }
            #KNG_SimpleCheatPanel_items [name="search"] { min-width: 0; flex: 1; }
            #KNG_SimpleCheatPanel_items [name="item"] { width: 100%; }
            #KNG_SimpleCheatPanel_items .kng-quantity-label { display: flex; align-items: center; gap: 6px; min-width: 0; }
            #KNG_SimpleCheatPanel_items .kng-selected-item { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #f4d49a; }
            #KNG_SimpleCheatPanel_items [name="quantity"] { width: 74px; flex: none; }
            #KNG_SimpleCheatPanel_items .kng-quantity-caption, #KNG_SimpleCheatPanel_items [type="submit"] { white-space: nowrap; }
            #KNG_SimpleCheatPanel_items [type="submit"] { color: #fff1d4; background: #493a22; border-color: #96784a; }
            #KNG_SimpleCheatPanel_items [type="submit"]:disabled { opacity: .5; cursor: default; }
            #KNG_SimpleCheatPanel_items [role="status"] { min-height: 16px; margin: 0; color: #c7d9cd; font-size: 11px; }
        `;
        document.head.appendChild(panelStyle);
    }

    function ensurePanel() {
        if (panel && document && document.body && !document.body.contains(panel)) {
            panel = null;
            expandButton?.remove();
        }
        if (panel || !document || !document.body) return;
        ensurePanelStyle();
        panel = document.createElement('section');
        panel.id = NAME + '_panel';
        panel.setAttribute('aria-label', '妹妹简单生活新手训练器');
        panel.addEventListener('click', handlePanelClick, true);
        panel.addEventListener('mousedown', function(event) { event.stopPropagation(); });
        panel.addEventListener('touchstart', function(event) { event.stopPropagation(); });
        panel.addEventListener('keydown', function(event) {
            if (event.code === 'Enter' || event.code === 'Space') event.stopPropagation();
        });
        document.body.appendChild(panel);
        expandButton = document.createElement('button');
        expandButton.id = NAME + '_expand';
        expandButton.type = 'button';
        expandButton.textContent = 'F1 展开';
        expandButton.setAttribute('aria-label', '展开新手训练器');
        expandButton.addEventListener('click', function(event) {
            event.stopPropagation();
            window.KNGSimpleCheatPanel.show();
            panel.querySelector('[data-action="hide"]').focus();
        });
        ['mousedown', 'touchstart'].forEach(function(type) {
            expandButton.addEventListener(type, function(event) { event.stopPropagation(); });
        });
        document.body.appendChild(expandButton);
        updatePanel();
    }

    function playMingdaoBreakSe() {
        try {
            if (window.AudioManager && AudioManager.playSe) {
                AudioManager.playSe({ name: 'Break', volume: 82, pitch: 115, pan: 0 });
            }
        } catch (e) {}
    }

    function showMingdaoAchievement() {
        var now = Date.now();
        if (now - lastMingdaoAchievementAt < 1500) return;
        lastMingdaoAchievementAt = now;
        playMingdaoBreakSe();
        if (!document || !document.body) return;
        if (!achievementPanel) {
            ensurePanelStyle();
            achievementPanel = document.createElement('div');
            achievementPanel.id = NAME + '_achievement';
            achievementPanel.setAttribute('role', 'status');
            document.body.appendChild(achievementPanel);
        }
        achievementPanel.innerHTML =
            '<span class="kng-achievement-title">名刀司命</span>' +
            '<strong class="kng-achievement-body">聆听名刀破碎的声音</strong>';
        achievementPanel.style.opacity = '1';
        achievementPanel.style.transform = 'translateX(0)';
        if (mingdaoAchievementTimer) clearTimeout(mingdaoAchievementTimer);
        mingdaoAchievementTimer = setTimeout(function() {
            if (!achievementPanel) return;
            achievementPanel.style.opacity = '0';
            achievementPanel.style.transform = 'translateX(12px)';
        }, 2600);
    }

    function updatePanel() {
        ensurePanel();
        if (!panel) return;
        panel.style.display = state.visible ? 'block' : 'none';
        expandButton.style.display = state.visible ? 'none' : 'block';
        if (!state.visible) return;
        var focus = document.activeElement;
        var focusedAction = focus && panel.contains(focus) && focus.getAttribute('data-action');
        var html = '<header class="kng-header"><h2>妹妹简单生活 · 新手训练器</h2>' +
            '<button class="kng-hide" type="button" data-action="hide" title="用 F1 或 Insert 重新打开">F1 隐藏</button></header>' +
            '<div class="kng-grid">';
        html += row('F2/1', '走路／游泳 1.5 倍', state.speed === 1 ? '×1.5' : '关闭', 'speed1');
        html += row('F3/2', '走路／游泳 2 倍', state.speed === 2 ? '×2' : '关闭', 'speed2');
        html += row('F4/3', '一击必杀', onOff(state.oneHit), 'oneHit');
        html += row('F5/4', '攻击/魔攻 x2', onOff(state.atk2), 'atk2');
        html += row('F6/5', '装备武器无磨损', onOff(state.noWear), 'noWear');
        html += row('F7/6', '无限生命', onOff(state.infiniteHp), 'infiniteHp');
        html += row('F8/7', '名刀司命（保 1 血）', onOff(state.oneHp), 'oneHp');
        html += row('F9/8', '剧情对话加速', onOff(state.storyFast), 'storyFast');
        html += row('F11', '防掉坑', onOff(state.antiFall), 'antiFall');
        html += row('', '无限背包', onOff(state.unlimitedBag), 'unlimitedBag');
        html += row('F10/9', '加 999999 金钱', '', 'gold');
        html += '<div class="kng-actions">' + row('F12/0', '一键启用推荐模式', '', 'recommended') +
            '<button type="button" data-action="items">添加物品</button></div>';
        html += '</div>';
        if (pendingFlash) html += '<div class="kng-status" role="status">' + pendingFlash + '</div>';
        html += '<footer class="kng-credit">B站grok小恶魔和gpt6Astra大人一起制作</footer>';
        panel.innerHTML = html;
        if (focusedAction) {
            var replacement = panel.querySelector('[data-action="' + focusedAction + '"]');
            if (replacement) replacement.focus({preventScroll: true});
        }
    }

    function handlePanelClick(event) {
        var node = event.target.closest('button[data-action]');
        if (!node || !panel.contains(node)) return;
        var action = node.getAttribute('data-action');
        if (action === 'hide') {
            window.KNGSimpleCheatPanel.hide();
            expandButton.focus();
        }
        else if (action === 'speed1') setSpeed(1);
        else if (action === 'speed2') setSpeed(2);
        else if (action === 'oneHit') toggle('oneHit', '一击必杀');
        else if (action === 'atk2') toggle('atk2', '攻击／魔攻翻倍');
        else if (action === 'noWear') toggle('noWear', '装备无磨损');
        else if (action === 'infiniteHp') setHealthMode('infiniteHp', '无限生命');
        else if (action === 'oneHp') setHealthMode('oneHp', '名刀保 1 血');
        else if (action === 'storyFast') toggle('storyFast', '剧情对话加速');
        else if (action === 'antiFall') toggle('antiFall', '防掉坑');
        else if (action === 'unlimitedBag') toggle('unlimitedBag', '无限背包');
        else if (action === 'gold') addGold();
        else if (action === 'recommended') recommendedMode();
        else if (action === 'items') openItemPicker();
        event.preventDefault();
        event.stopPropagation();
    }

    function canAddItems() {
        return window.$gameParty && window.$gameMap && $gameMap.mapId() > 0;
    }

    function itemCatalog() {
        var groups = [
            { type: 'item', label: '道具', entries: window.$dataItems },
            { type: 'weapon', label: '武器', entries: window.$dataWeapons },
            { type: 'armor', label: '防具', entries: window.$dataArmors }
        ];
        return groups.flatMap(function(group) {
            return (group.entries || []).filter(function(item) {
                return item && !item.baseItemId && item.name && item.name.trim();
            }).map(function(item) {
                return { key: group.type + ':' + item.id, type: group.type, label: group.label, item: item };
            });
        });
    }

    function itemCount(item) {
        return $gameParty.numIndependentItems ? $gameParty.numIndependentItems(item) : $gameParty.numItems(item);
    }

    function openItemPicker() {
        if (!canAddItems()) {
            flash('开始游戏或读档后即可添加物品');
            return;
        }
        if (itemDialog && itemDialog.open) return;
        if (!itemDialog || !itemDialog.isConnected) createItemDialog();
        itemDialog.querySelector('form').reset();
        itemDialog.querySelector('[name="search"]').dispatchEvent(new Event('input'));
        if (window.Input) Input.clear();
        if (window.TouchInput) TouchInput.clear();
        itemDialog.showModal();
    }

    function createItemDialog() {
        ensurePanelStyle();
        itemDialog = document.createElement('dialog');
        itemDialog.id = NAME + '_items';
        itemDialog.setAttribute('aria-label', '添加物品');
        itemDialog.innerHTML = '<div class="kng-item-head"><h2>添加物品</h2>' +
            '<button type="button" class="kng-item-close">关闭</button></div>' +
            '<form><div class="kng-item-controls">' +
            '<input name="search" type="search" aria-label="搜索物品" placeholder="输入中文名称或编号" autocomplete="off" autofocus>' +
            '<select name="category" aria-label="物品分类"><option value="all">全部</option><option value="item">道具</option>' +
            '<option value="weapon">武器</option><option value="armor">防具</option></select></div>' +
            '<select name="item" size="7" aria-label="搜索结果"></select>' +
            '<div class="kng-item-controls"><label class="kng-quantity-label"><span class="kng-selected-item"></span>' +
            '<span class="kng-quantity-caption">数量</span><input name="quantity" type="number" inputmode="numeric" min="1" max="99" step="1" value="1" required></label>' +
            '<button type="submit" disabled>添加到背包</button></div><p role="status"></p></form>';
        document.body.appendChild(itemDialog);

        var form = itemDialog.querySelector('form');
        var search = form.elements.namedItem('search');
        var category = form.elements.namedItem('category');
        var results = form.elements.namedItem('item');
        var quantity = form.elements.namedItem('quantity');
        var selectedName = form.querySelector('.kng-selected-item');
        var submit = form.querySelector('[type="submit"]');
        var status = form.querySelector('[role="status"]');
        var shown = new Map();

        function updateResults() {
            var previous = results.value;
            var query = search.value.trim().normalize('NFKC').toLowerCase();
            var number = query.match(/^(?:#|编号\s*)?(\d+)$/);
            var found = itemCatalog().filter(function(entry) {
                return (category.value === 'all' || category.value === entry.type) &&
                    (entry.item.name.normalize('NFKC').toLowerCase().includes(query) ||
                    (number && entry.item.id === Number(number[1])));
            });
            shown = new Map(found.map(function(entry) { return [entry.key, entry.item]; }));
            results.replaceChildren.apply(results, found.map(function(entry) {
                return new Option(entry.item.name + ' · ' + entry.label + ' #' + entry.item.id, entry.key);
            }));
            results.value = previous;
            updateSelection(false);
            status.textContent = found.length ? '' : '没有找到匹配的物品';
        }

        function updateSelection(focusQuantity) {
            var item = shown.get(results.value);
            submit.disabled = !item;
            selectedName.textContent = item ? item.name : '';
            selectedName.title = selectedName.textContent;
            quantity.max = item && state.unlimitedBag && !window.DataManager?.isIndependent?.(item) ? '999999' : '99';
            if (item && focusQuantity) {
                quantity.focus();
                quantity.select();
            }
        }

        search.addEventListener('input', updateResults);
        category.addEventListener('change', updateResults);
        results.addEventListener('change', function() { updateSelection(false); });
        results.addEventListener('click', function() { updateSelection(true); });
        results.addEventListener('keydown', function(event) {
            if (event.key === 'Enter') {
                event.preventDefault();
                updateSelection(true);
            }
        });
        form.addEventListener('submit', function(event) {
            event.preventDefault();
            var item = shown.get(results.value);
            var amount = Number(quantity.value);
            if (!item || !canAddItems() || !Number.isInteger(amount) || amount < 1 || amount > Number(quantity.max)) return;
            var before = itemCount(item);
            try { $gameParty.gainItem(item, amount, false); }
            catch (error) { console.warn(NAME + ' item grant failed', error); }
            var added = itemCount(item) - before;
            status.textContent = added > 0 ? '已添加 ' + item.name + ' ×' + added : '未能添加，背包内数量未变化';
        });
        itemDialog.querySelector('.kng-item-close').addEventListener('click', function() { itemDialog.close(); });
        itemDialog.addEventListener('keydown', function(event) {
            if (event.target === search && event.key === 'Enter' && !event.isComposing) event.preventDefault();
            event.stopPropagation();
        });
        ['mousedown', 'touchstart', 'wheel'].forEach(function(type) {
            itemDialog.addEventListener(type, function(event) { event.stopPropagation(); });
        });
        itemDialog.addEventListener('close', function() {
            if (window.Input) Input.clear();
            if (window.TouchInput) TouchInput.clear();
        });
    }

    function toggle(key, label) {
        state[key] = !state[key];
        if (state.noWear && key === 'noWear') protectEquippedDurability();
        safeSave();
        flash(label + ' · ' + onOff(state[key]));
    }

    function setHealthMode(key, label) {
        if (!state[key]) state[key === 'oneHp' ? 'infiniteHp' : 'oneHp'] = false;
        toggle(key, label);
    }

    function setSpeed(value) {
        state.speed = state.speed === value ? 0 : value;
        safeSave();
        flash('走路／游泳速度 ' + speedLabel());
    }

    function addGold() {
        try {
            if ($gameParty && typeof $gameParty.gainGold === 'function') {
                $gameParty.gainGold(999999);
                flash('金钱 +999999');
            }
        } catch (e) {
            flash('加钱失败，请进入游戏后再试');
        }
    }

    function recommendedMode() {
        state.speed = 1;
        state.atk2 = true;
        state.noWear = true;
        state.oneHp = true;
        state.infiniteHp = false;
        state.oneHit = false;
        state.antiFall = true;
        protectEquippedDurability();
        safeSave();
        flash('已启用推荐模式');
    }

    function handleKey(event) {
        if (event.repeat || (itemDialog && itemDialog.open)) return;
        var code = event.code || '';
        var keyCode = event.keyCode || 0;
        var handled = true;
        if (code === 'F1' || code === 'Insert' || keyCode === 112 || keyCode === 45) {
            state.visible = !state.visible;
            safeSave();
            updatePanel();
        } else if (code === 'F2' || code === 'Numpad1' || keyCode === 113 || keyCode === 97) {
            setSpeed(1);
        } else if (code === 'F3' || code === 'Numpad2' || keyCode === 114 || keyCode === 98) {
            setSpeed(2);
        } else if (code === 'F4' || code === 'Numpad3' || keyCode === 115 || keyCode === 99) {
            toggle('oneHit', '一击必杀');
        } else if (code === 'F5' || code === 'Numpad4' || keyCode === 116 || keyCode === 100) {
            toggle('atk2', '攻击／魔攻翻倍');
        } else if (code === 'F6' || code === 'Numpad5' || keyCode === 117 || keyCode === 101) {
            toggle('noWear', '装备无磨损');
        } else if (code === 'F7' || code === 'Numpad6' || keyCode === 118 || keyCode === 102) {
            setHealthMode('infiniteHp', '无限生命');
        } else if (code === 'F8' || code === 'Numpad7' || keyCode === 119 || keyCode === 103) {
            setHealthMode('oneHp', '名刀保 1 血');
        } else if (code === 'F9' || code === 'Numpad8' || keyCode === 120 || keyCode === 104) {
            toggle('storyFast', '剧情对话加速');
        } else if (code === 'F10' || code === 'Numpad9' || keyCode === 121 || keyCode === 105) {
            addGold();
        } else if (code === 'F11' || keyCode === 122) {
            toggle('antiFall', '防掉坑');
        } else if (code === 'F12' || code === 'Numpad0' || keyCode === 123 || keyCode === 96) {
            recommendedMode();
        } else {
            handled = false;
        }
        if (handled) {
            event.preventDefault();
            event.stopPropagation();
            updatePanel();
            return false;
        }
    }

    safeLoad();
    document.addEventListener('keydown', handleKey, true);
    var panelTimer = setInterval(function() {
        ensurePanel();
        if (flashTimer > 0) {
            flashTimer--;
            if (flashTimer === 0) {
                pendingFlash = '';
                updatePanel();
            }
        }
        if (state.infiniteHp || state.oneHp) healParty();
        if (state.noWear) protectEquippedDurability();
    }, 250);

    var _Game_Player_distancePerFrame = Game_Player.prototype.distancePerFrame;
    Game_Player.prototype.distancePerFrame = function() {
        var distance = _Game_Player_distancePerFrame.call(this);
        if (!state.speed || distance <= 0 || this.isInVehicle() || this.isMoveRouteForcing() ||
            (window.$gameMap && $gameMap.isEventRunning())) return distance;
        var actor = window.$gameParty?.leader?.();
        if (this._dpf == null && actor?.isStateAffected?.(67)) {
            var waterRate = window.$dataStates?.[67]?.rateXParams?.[1];
            if (waterRate > 0 && waterRate < 1) {
                var flat = actor.xparamFlat(1);
                var ratio = (actor.eva - flat) / waterRate + flat;
                var baseSpeed = this._moveSpeed + (this.isDashing() ? Math.max(this._moveSpeed, 16) : 0);
                // Undo the water state's multiplier without changing the actor's stats.
                distance = Math.max(distance, Math.max(1, Math.round(baseSpeed * ratio)) / 256);
            }
        }
        return distance * (state.speed === 1 ? 1.5 : 2);
    };

    if (window.Game_Party && Game_Party.prototype.maxItems) {
        var maxPartyItems = Game_Party.prototype.maxItems;
        Game_Party.prototype.maxItems = function(item) {
            var stockMax = maxPartyItems.call(this, item);
            if (!item || window.DataManager?.isIndependent?.(item)) return stockMax;
            // The engine clamps even when consuming an item, so keep existing excess.
            return Math.max(state.unlimitedBag ? 999999 : stockMax, this.numItems(item));
        };
    }

    function isMessageTimingLocked(message) {
        return message._drill_COWC_timeoutFastForwardLocked ||
            (message.drill_COWC_hasPendingEventTimeout && message.drill_COWC_hasPendingEventTimeout());
    }

    function canAccelerateMessage(message) {
        return state.storyFast && message._textState && !isMessageTimingLocked(message);
    }

    function hasPendingMessageInput(message) {
        if (!window.$gameMessage || message._textState) return false;
        return $gameMessage.isChoice() || $gameMessage.isNumberInput() || $gameMessage.isItemChoice();
    }

    var _Window_Message_updateShowFast = Window_Message.prototype.updateShowFast;
    Window_Message.prototype.updateShowFast = function() {
        _Window_Message_updateShowFast.call(this);
        if (!canAccelerateMessage(this)) return;
        this._showFast = true;
        this._drill_DMS_waitCount = 0;
    };

    var _Window_Message_startWait = Window_Message.prototype.startWait;
    Window_Message.prototype.startWait = function(count) {
        if (count > 0 && canAccelerateMessage(this)) count = Math.ceil(count / 3);
        return _Window_Message_startWait.call(this, count);
    };

    var _Window_Message_updateInput = Window_Message.prototype.updateInput;
    Window_Message.prototype.updateInput = function() {
        var handled = _Window_Message_updateInput.call(this);
        if (!state.storyFast || !this.pause || isMessageTimingLocked(this) ||
            (this.isHidden && this.isHidden()) || this.isAnySubWindowActive() || hasPendingMessageInput(this)) {
            this._kngDialogueAdvanceFrames = 0;
            return handled;
        }

        this._kngDialogueAdvanceFrames = (this._kngDialogueAdvanceFrames || 0) + 1;
        if (this._kngDialogueAdvanceFrames >= DIALOGUE_ADVANCE_FRAMES) {
            this._kngDialogueAdvanceFrames = 0;
            this.pause = false;
            if (!this._textState) this.terminateMessage();
        }
        return true;
    };

    function isPlainDialogueGap(interpreter) {
        var list = interpreter._list;
        var index = interpreter._index;
        var wait = list && list[index];
        var next = list && list[index + 1];
        if (!wait || !next || next.code !== 101 || next.indent !== wait.indent) return false;
        for (var i = index - 1; i >= 0 && list[i].code === 401; i--) {}
        return i >= 0 && list[i].code === 101 && list[i].indent === wait.indent;
    }

    var _Game_Interpreter_command230 = Game_Interpreter.prototype.command230;
    Game_Interpreter.prototype.command230 = function(params) {
        if (state.storyFast && params[0] > MAX_DIALOGUE_GAP_FRAMES && isPlainDialogueGap(this) &&
            !(window.Garasu_HasPendingEventTimeoutFor && window.Garasu_HasPendingEventTimeoutFor(this))) {
            return _Game_Interpreter_command230.call(this, [MAX_DIALOGUE_GAP_FRAMES]);
        }
        return _Game_Interpreter_command230.call(this, params);
    };

    if (window.Game_Temp && Game_Temp.prototype.reserveCommonEvent) {
        var _Game_Temp_reserveCommonEvent = Game_Temp.prototype.reserveCommonEvent;
        Game_Temp.prototype.reserveCommonEvent = function(commonEventId) {
            if (shouldBlockFallCommonEvent(commonEventId)) {
                flash('已防止掉坑');
                return;
            }
            return _Game_Temp_reserveCommonEvent.call(this, commonEventId);
        };
    }

    function installQjFallGuard() {
        if (!window.Game_Map || !Game_Map.prototype.steupCEQJ || Game_Map.prototype.steupCEQJ._kngAntiFallWrapped) return;
        var original = Game_Map.prototype.steupCEQJ;
        Game_Map.prototype.steupCEQJ = function(value, eid, reSetData, extraData) {
            if (state.antiFall && Number(value) === 135 && Number(eid) === 1 && isLavaMap()) {
                var player = window.$gamePlayer;
                if (player && (reSetData?.lavaCliffLanding || lavaRegion(playerTile(player)) === 250)) {
                    if (returnFromLava(player)) return;
                    return original.apply(this, arguments);
                }
            }
            if (shouldBlockFallCommonEvent(value, eid)) {
                flash('已防止掉坑');
                return;
            }
            return original.apply(this, arguments);
        };
        Game_Map.prototype.steupCEQJ._kngAntiFallWrapped = true;
    }

    installQjFallGuard();
    var movementEffects = window.QJ && QJ.MPMZ && QJ.MPMZ.tl;
    var lastLavaFloor = null;

    function isLavaMap() {
        return Boolean(window.$dataMap?.note?.includes('<Lava Terrain>'));
    }

    function playerTile(player) {
        return { x: Math.floor(player.centerRealX()), y: Math.floor(player.centerRealY()) };
    }

    function lavaRegion(tile) {
        return movementEffects?.ex_groundRegionId?.(tile.x, tile.y) ?? $gameMap.regionId(tile.x, tile.y);
    }

    function isSolidLavaFloor(tile) {
        var x = tile.x, y = tile.y;
        if (!$gameMap.isValid(x, y)) return false;
        var region = lavaRegion(tile);
        if (region === 250 || region === 254 || region === 255) return false;
        return (region !== 0 && $gameMap.allowPlayerRegions?.().includes(region)) ||
            [2, 4, 6, 8].some(function(direction) { return $gameMap.isPassable(x, y, direction); });
    }

    function findLavaFloor(origin) {
        if (lastLavaFloor?.mapId === $gameMap.mapId() && isSolidLavaFloor(lastLavaFloor)) return lastLavaFloor;
        var nearest = null;
        var nearestDistance = Infinity;
        for (var y = 0; y < $gameMap.height(); y++) {
            for (var x = 0; x < $gameMap.width(); x++) {
                var distance = Math.abs(x - origin.x) + Math.abs(y - origin.y);
                if (distance >= nearestDistance || !isSolidLavaFloor({ x: x, y: y })) continue;
                nearest = { x: x, y: y };
                nearestDistance = distance;
                if (distance === 0) return nearest;
            }
        }
        return nearest;
    }

    function lavaFallReason() {
        var reason = window.$gameStrings?.value(20);
        return reason === '掉入熔浆' || reason === '高处坠落' ? reason : '';
    }

    function clearLavaFall(player, reason) {
        for (var event of $gameMap._commonEventQJ || []) {
            if (event.commonEventId === 135) event.terminate();
        }
        var fallList = window.$dataCommonEvents?.[135]?.list;
        for (var interpreter = $gameMap._interpreter; interpreter && fallList; interpreter = interpreter._childInterpreter) {
            if (interpreter._list === fallList) interpreter.terminate();
        }
        for (var id of $gameMap.getGroupBulletListQJ?.('wallFall')?.slice() || []) {
            $gameMap.bulletQJ(id)?.setDead();
        }
        movementEffects.ex_wallFallLand(0);
        player.drill_EASe_stopAct();
        if (reason === '掉入熔浆') {
            var actor = $gameParty.leader();
            actor.removeState(69);
            if (actor.hp <= 0) actor.setHp(1);
            $gameSwitches.setValue(14, false);
            player.startOpacity(2, 255);
        }
    }

    function returnFromLava(player) {
        var tile = findLavaFloor(playerTile(player));
        if (!tile) return false;
        var reason = lavaFallReason();
        if (reason) clearLavaFall(player, reason);
        player.locate(tile.x, tile.y);
        flash('已避开熔岩坠落');
        return true;
    }

    var updatePlayer = Game_Player.prototype.update;
    Game_Player.prototype.update = function() {
        if (!isLavaMap()) lastLavaFloor = null;
        else if (!this.isTransferring()) {
            var falling = lavaFallReason();
            if (falling && state.antiFall) returnFromLava(this);
            else if (!falling && !this.isJumping() && this._Drill_ECE?.playing_type !== '空中飘浮') {
                var tile = playerTile(this);
                if (isSolidLavaFloor(tile)) lastLavaFloor = { mapId: $gameMap.mapId(), x: tile.x, y: tile.y };
            }
        }
        return updatePlayer.apply(this, arguments);
    };

    if (movementEffects && typeof movementEffects.ex_wallFall === 'function') {
        var wallFall = movementEffects.ex_wallFall;
        movementEffects.ex_wallFall = function(x, y, lavaCliff) {
            if (state.antiFall && lavaCliff && isLavaMap() && returnFromLava($gamePlayer)) return;
            return wallFall.apply(this, arguments);
        };
    }
    if (movementEffects && typeof movementEffects.ex_playerFallCheck === 'function') {
        var checkPlayerFall = movementEffects.ex_playerFallCheck;
        movementEffects.ex_playerFallCheck = function(terrain) {
            // The white rabbit's trap runs its own collision event before the common fall handler.
            if (state.antiFall && terrain === 'rabbitHole') return false;
            return checkPlayerFall.apply(this, arguments);
        };
    }
    if (movementEffects && typeof movementEffects.ex_checkPlayerIsOnRope === 'function') {
        var checkPlayerIsOnRope = movementEffects.ex_checkPlayerIsOnRope;
        movementEffects.ex_checkPlayerIsOnRope = function() {
            // The lava callback identifies actual rope crossings before it queues a fall.
            if (!state.antiFall || isLavaMap()) return checkPlayerIsOnRope.apply(this, arguments);
        };
    }

    if (movementEffects) {
        ['checkplayerWeaponWeight', 'checkplayerGearWeight'].forEach(function(method) {
            var checkWeight = movementEffects[method];
            if (typeof checkWeight !== 'function') return;
            movementEffects[method] = function() {
                return state.unlimitedBag || checkWeight.apply(this, arguments);
            };
        });
        var inventoryWeight = movementEffects.ex_playerInventoryWeight;
        var describeInventory = movementEffects.ex_playerCheckInventory;
        var attractItem = movementEffects.ex_ManekiNeko;
        var bypassMagnetCapacity = false;
        if (inventoryWeight && attractItem) {
            movementEffects.ex_playerInventoryWeight = function() {
                return bypassMagnetCapacity ? -1 : inventoryWeight.apply(this, arguments);
            };
            movementEffects.ex_ManekiNeko = function() {
                var previous = bypassMagnetCapacity;
                bypassMagnetCapacity = state.unlimitedBag;
                try { return attractItem.apply(this, arguments); }
                finally { bypassMagnetCapacity = previous; }
            };
        }
        if (inventoryWeight && describeInventory) {
            movementEffects.ex_playerCheckInventory = function(type) {
                if (state.unlimitedBag && (type === 'weapon' || type === 'gear')) {
                    return '\\c[6]' + inventoryWeight.call(this, type) + '\\c[0]/∞';
                }
                return describeInventory.apply(this, arguments);
            };
        }
    }
    var qjFallGuardTimer = setInterval(function() {
        installQjFallGuard();
        if (window.Game_Map && Game_Map.prototype.steupCEQJ && Game_Map.prototype.steupCEQJ._kngAntiFallWrapped) {
            clearInterval(qjFallGuardTimer);
        }
    }, 500);

    var _Game_BattlerBase_param = Game_BattlerBase.prototype.param;
    Game_BattlerBase.prototype.param = function(paramId) {
        var value = _Game_BattlerBase_param.call(this, paramId);
        if (isActorUnit(this)) {
            if (state.atk2 && (paramId === 2 || paramId === 4)) value *= 2;
        }
        return Math.round(value);
    };

    var _Game_Action_makeDamageValue = Game_Action.prototype.makeDamageValue;
    Game_Action.prototype.makeDamageValue = function(target, critical) {
        var value = _Game_Action_makeDamageValue.call(this, target, critical);
        if (state.oneHit && value > 0 && this.isHpEffect() && isActorUnit(this.subject()) && isEnemyUnit(target)) {
            return Math.max(value, target.hp);
        }
        return value;
    };

    var _Game_Actor_durabilityBreakItem = Game_Actor.prototype.durabilityBreakItem;
    if (_Game_Actor_durabilityBreakItem) {
        Game_Actor.prototype.durabilityBreakItem = function(obj) {
            if (state.noWear && obj && isEquippedItem(obj)) {
                protectDurabilityItem(obj);
                restoreDurability(obj);
                return;
            }
            return _Game_Actor_durabilityBreakItem.call(this, obj);
        };
    }

    var _Game_Action_executeHpDamage = Game_Action.prototype.executeHpDamage;
    Game_Action.prototype.executeHpDamage = function(target, value) {
        if (value > 0 && isActorUnit(target)) {
            if (state.infiniteHp) value = 0;
            else if (state.oneHp && target.hp > 1 && value >= target.hp) {
                showMingdaoAchievement();
                value = target.hp - 1;
            }
        }
        _Game_Action_executeHpDamage.call(this, target, value);
        if (isActorUnit(target)) {
            if (state.infiniteHp) target.setHp(target.mhp);
            else if (state.oneHp && target.hp <= 0) target.setHp(1);
        }
    };

    function shouldProtectActor(actor) {
        return isActorUnit(actor) && (state.infiniteHp || state.oneHp);
    }

    function protectedHp(actor, hp) {
        hp = Number(hp) || 0;
        if (state.infiniteHp) return actor.mhp;
        if (state.oneHp && hp <= 0) {
            showMingdaoAchievement();
            return 1;
        }
        return hp;
    }

    function removeDeathState(actor) {
        if (!actor || typeof actor.deathStateId !== 'function') return;
        var deathStateId = actor.deathStateId();
        if (actor.hp > 0 && actor.isStateAffected && actor.isStateAffected(deathStateId)) {
            actor.removeState(deathStateId);
        }
    }

    var _Game_BattlerBase_setHp = Game_BattlerBase.prototype.setHp;
    Game_BattlerBase.prototype.setHp = function(hp) {
        if (shouldProtectActor(this)) hp = protectedHp(this, hp);
        _Game_BattlerBase_setHp.call(this, hp);
        if (shouldProtectActor(this) && this.hp <= 0) {
            this._hp = protectedHp(this, this.hp);
            this.refresh();
        }
        if (shouldProtectActor(this)) removeDeathState(this);
    };

    var _Game_BattlerBase_die = Game_BattlerBase.prototype.die;
    Game_BattlerBase.prototype.die = function() {
        if (shouldProtectActor(this)) {
            if (state.oneHp) showMingdaoAchievement();
            this._hp = state.infiniteHp ? this.mhp : 1;
            removeDeathState(this);
            if (this.refresh) this.refresh();
            return;
        }
        _Game_BattlerBase_die.call(this);
    };

    var _Game_Battler_addState = Game_Battler.prototype.addState;
    Game_Battler.prototype.addState = function(stateId) {
        if (shouldProtectActor(this) && stateId === this.deathStateId()) {
            if (state.oneHp) showMingdaoAchievement();
            this.setHp(state.infiniteHp ? this.mhp : 1);
            removeDeathState(this);
            return;
        }
        _Game_Battler_addState.call(this, stateId);
    };

    var _Game_Battler_onTurnEnd = Game_Battler.prototype.onTurnEnd;
    Game_Battler.prototype.onTurnEnd = function() {
        _Game_Battler_onTurnEnd.call(this);
        if (isActorUnit(this)) {
            if (state.infiniteHp) this.setHp(this.mhp);
            else if (state.oneHp && this.hp <= 0) this.setHp(1);
        }
    };

    var _Game_SelfVariables_setValue = window.Game_SelfVariables && Game_SelfVariables.prototype.setValue;
    if (_Game_SelfVariables_setValue) {
        Game_SelfVariables.prototype.setValue = function(key, value) {
            try {
                if (state.oneHit && Array.isArray(key) && key[2] === 'HP' && $gameMap && key[0] === $gameMap.mapId()) {
                    var oldValue = Number(this.value(key)) || 0;
                    var newValue = Number(value) || 0;
                    if (oldValue > 0 && newValue < oldValue) {
                        var mhpKey = [key[0], key[1], 'MHP'];
                        var maxValue = Number(this.value(mhpKey)) || oldValue;
                        var percentDamage = Math.max(1, Math.ceil(maxValue * 0.34) * 3);
                        var originalDamage = oldValue - newValue;
                        value = Math.max(0, oldValue - Math.max(originalDamage, percentDamage));
                    }
                }
            } catch (e) {}
            return _Game_SelfVariables_setValue.call(this, key, value);
        };
    }

    window.KNGSimpleCheatPanel = {
        state: state,
        save: safeSave,
        show: function() { state.visible = true; safeSave(); updatePanel(); },
        hide: function() { state.visible = false; safeSave(); updatePanel(); }
    };
})();
