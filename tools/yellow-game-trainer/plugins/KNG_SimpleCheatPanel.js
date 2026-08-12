/*:
 * @plugindesc Simple trainer panel for 和存在感薄弱妹妹一起的简单生活.
 * @author kennedymike936-lang + Codex
 *
 * @help
 * Hotkeys:
 * F1 / Insert: show or hide panel
 * F2 / Numpad1: walk speed +1
 * F3 / Numpad2: walk speed +2
 * F4 / Numpad3: one-hit kill
 * F5 / Numpad4: ATK/MAT x2
 * F6 / Numpad5: equipped weapon/armor no durability loss
 * F7 / Numpad6: infinite HP
 * F8 / Numpad7: Mingdao Siming, keep at least 1 HP
 * F9 / Numpad8: infinite MP/TP
 * F10 / Numpad9: add 999999 gold once
 * F11: prevent pit falls
 * F12 / Numpad0: recommended easy mode
 */
(function() {
    'use strict';

    var NAME = 'KNG_SimpleCheatPanel';
    var STORAGE_KEY = NAME + '_state_v1';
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
        infiniteMpTp: false,
        antiFall: false
    };
    var panel = null;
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
            if (state.infiniteMpTp) {
                if (actor.mp < actor.mmp) actor.setMp(actor.mmp);
                if (actor.tp < actor.maxTp()) actor.setTp(actor.maxTp());
            }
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
                        if (state.noWear && isEquippedItem(this) && next >= 0) {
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
        return value ? 'ON' : 'off';
    }

    function speedLabel() {
        if (state.speed === 2) return '+4';
        if (state.speed === 1) return '+2';
        return 'off';
    }

    function shouldBlockFallCommonEvent(commonEventId, characterId) {
        var id = Number(commonEventId);
        if (!state.antiFall || FALL_COMMON_EVENTS[id] !== true) return false;
        if (characterId === undefined || characterId === null) return true;
        return Number(characterId) <= 0;
    }

    function flash(text) {
        pendingFlash = text;
        flashTimer = 90;
        updatePanel();
    }

    function row(key, label, value, action) {
        var color = (value === 'ON' || value === '+1' || value === '+2' || value === '+4') ? '#8ff0a4' : '#c6ccd6';
        var data = action ? ' data-action="' + action + '"' : '';
        var cursor = action ? 'cursor:pointer;' : '';
        return '<div' + data + ' style="display:flex;gap:8px;align-items:center;justify-content:space-between;margin:2px 0;' + cursor + '">' +
            '<span><b style="color:#ffd166;">' + key + '</b> ' + label + '</span>' +
            '<span style="color:' + color + ';font-weight:700;">' + value + '</span>' +
            '</div>';
    }

    function ensurePanel() {
        if (panel && document && document.body && !document.body.contains(panel)) {
            panel = null;
        }
        if (panel || !document || !document.body) return;
        panel = document.createElement('div');
        panel.id = NAME + '_panel';
        panel.style.position = 'fixed';
        panel.style.left = '10px';
        panel.style.top = '10px';
        panel.style.zIndex = '2147483647';
        panel.style.minWidth = '250px';
        panel.style.padding = '10px 12px';
        panel.style.background = 'rgba(10, 14, 22, 0.86)';
        panel.style.border = '1px solid rgba(255,255,255,0.22)';
        panel.style.borderRadius = '6px';
        panel.style.boxShadow = '0 6px 18px rgba(0,0,0,0.35)';
        panel.style.color = '#eef3ff';
        panel.style.font = '14px/1.35 "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
        panel.style.pointerEvents = 'auto';
        panel.style.userSelect = 'none';
        panel.addEventListener('click', handlePanelClick, true);
        document.body.appendChild(panel);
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
            achievementPanel = document.createElement('div');
            achievementPanel.id = NAME + '_achievement';
            achievementPanel.style.position = 'fixed';
            achievementPanel.style.left = '52px';
            achievementPanel.style.top = '330px';
            achievementPanel.style.zIndex = '2147483647';
            achievementPanel.style.width = '330px';
            achievementPanel.style.padding = '10px 14px';
            achievementPanel.style.background = 'rgba(18, 20, 24, 0.92)';
            achievementPanel.style.border = '2px solid rgba(214, 185, 92, 0.95)';
            achievementPanel.style.boxShadow = '0 8px 24px rgba(0,0,0,0.42)';
            achievementPanel.style.color = '#f7f1dc';
            achievementPanel.style.font = '15px/1.35 "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
            achievementPanel.style.pointerEvents = 'none';
            achievementPanel.style.opacity = '0';
            achievementPanel.style.transform = 'translateX(-22px)';
            achievementPanel.style.transition = 'opacity 180ms ease, transform 180ms ease';
            document.body.appendChild(achievementPanel);
        }
        achievementPanel.innerHTML =
            '<div style="color:#ffe08a;font-size:13px;font-weight:700;">成就达成！</div>' +
            '<div style="font-size:17px;font-weight:800;margin-top:2px;">聆听名刀破碎的声音</div>';
        achievementPanel.style.opacity = '1';
        achievementPanel.style.transform = 'translateX(0)';
        if (mingdaoAchievementTimer) clearTimeout(mingdaoAchievementTimer);
        mingdaoAchievementTimer = setTimeout(function() {
            if (!achievementPanel) return;
            achievementPanel.style.opacity = '0';
            achievementPanel.style.transform = 'translateX(-22px)';
        }, 2600);
    }

    function updatePanel() {
        ensurePanel();
        if (!panel) return;
        panel.style.display = state.visible ? 'block' : 'none';
        if (!state.visible) return;
        var html = '<div style="font-weight:800;margin-bottom:6px;color:#ffffff;">妹妹简单生活 训练器</div>';
        html += row('F2/1', '走路速度 +2', state.speed === 1 ? '+2' : 'off', 'speed1');
        html += row('F3/2', '走路速度 +4', state.speed === 2 ? '+4' : 'off', 'speed2');
        html += row('F4/3', '一击必杀', onOff(state.oneHit), 'oneHit');
        html += row('F5/4', '攻击/魔攻 x2', onOff(state.atk2), 'atk2');
        html += row('F6/5', '装备武器无磨损', onOff(state.noWear), 'noWear');
        html += row('F7/6', '无限生命', onOff(state.infiniteHp), 'infiniteHp');
        html += row('F8/7', '名刀司命保 1 血', onOff(state.oneHp), 'oneHp');
        html += row('F9/8', '无限 MP/TP', onOff(state.infiniteMpTp), 'infiniteMpTp');
        html += row('F11', '防掉坑', onOff(state.antiFall), 'antiFall');
        html += '<div style="margin-top:6px;color:#bac6d8;">F10/9 加 999999 金钱，F12/0 推荐模式</div>';
        if (pendingFlash) html += '<div style="margin-top:6px;color:#7dd3fc;">' + pendingFlash + '</div>';
        panel.innerHTML = html;
    }

    function handlePanelClick(event) {
        var node = event.target;
        while (node && node !== panel && !node.getAttribute('data-action')) {
            node = node.parentNode;
        }
        if (!node || node === panel) return;
        var action = node.getAttribute('data-action');
        if (action === 'speed1') setSpeed(1);
        else if (action === 'speed2') setSpeed(2);
        else if (action === 'oneHit') toggle('oneHit', 'one-hit kill');
        else if (action === 'atk2') toggle('atk2', 'ATK/MAT x2');
        else if (action === 'noWear') toggle('noWear', 'equipment no wear');
        else if (action === 'infiniteHp') toggle('infiniteHp', 'infinite HP');
        else if (action === 'oneHp') toggle('oneHp', 'Mingdao Siming');
        else if (action === 'infiniteMpTp') toggle('infiniteMpTp', 'infinite MP/TP');
        else if (action === 'antiFall') toggle('antiFall', 'pit guard');
        event.preventDefault();
        event.stopPropagation();
    }

    function toggle(key, label) {
        state[key] = !state[key];
        safeSave();
        flash(label + ': ' + (state[key] ? 'ON' : 'off'));
    }

    function setSpeed(value) {
        state.speed = state.speed === value ? 0 : value;
        safeSave();
        flash('walk speed: ' + speedLabel());
    }

    function addGold() {
        try {
            if ($gameParty && typeof $gameParty.gainGold === 'function') {
                $gameParty.gainGold(999999);
                flash('gold +999999');
            }
        } catch (e) {
            flash('gold failed');
        }
    }

    function recommendedMode() {
        state.speed = 1;
        state.atk2 = true;
        state.noWear = true;
        state.oneHp = true;
        state.infiniteHp = false;
        state.oneHit = false;
        state.infiniteMpTp = true;
        state.antiFall = true;
        safeSave();
        flash('recommended easy mode ON');
    }

    function handleKey(event) {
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
            toggle('oneHit', 'one-hit kill');
        } else if (code === 'F5' || code === 'Numpad4' || keyCode === 116 || keyCode === 100) {
            toggle('atk2', 'ATK/MAT x2');
        } else if (code === 'F6' || code === 'Numpad5' || keyCode === 117 || keyCode === 101) {
            toggle('noWear', 'equipment no wear');
        } else if (code === 'F7' || code === 'Numpad6' || keyCode === 118 || keyCode === 102) {
            toggle('infiniteHp', 'infinite HP');
        } else if (code === 'F8' || code === 'Numpad7' || keyCode === 119 || keyCode === 103) {
            toggle('oneHp', '1 HP safeguard');
        } else if (code === 'F9' || code === 'Numpad8' || keyCode === 120 || keyCode === 104) {
            toggle('infiniteMpTp', 'infinite MP/TP');
        } else if (code === 'F10' || code === 'Numpad9' || keyCode === 121 || keyCode === 105) {
            addGold();
        } else if (code === 'F11' || keyCode === 122) {
            toggle('antiFall', 'pit guard');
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
        if (state.infiniteHp || state.oneHp || state.infiniteMpTp) healParty();
        if (state.noWear) protectEquippedDurability();
    }, 250);

    var _Game_Player_realMoveSpeed = Game_Player.prototype.realMoveSpeed;
    Game_Player.prototype.realMoveSpeed = function() {
        var value = _Game_Player_realMoveSpeed.call(this);
        if (state.speed === 1) value += 2;
        if (state.speed === 2) value += 4;
        return value;
    };

    if (window.Game_Temp && Game_Temp.prototype.reserveCommonEvent) {
        var _Game_Temp_reserveCommonEvent = Game_Temp.prototype.reserveCommonEvent;
        Game_Temp.prototype.reserveCommonEvent = function(commonEventId) {
            if (shouldBlockFallCommonEvent(commonEventId)) {
                flash('pit fall blocked');
                return;
            }
            return _Game_Temp_reserveCommonEvent.call(this, commonEventId);
        };
    }

    function installQjFallGuard() {
        if (!window.Game_Map || !Game_Map.prototype.steupCEQJ || Game_Map.prototype.steupCEQJ._kngAntiFallWrapped) return;
        var original = Game_Map.prototype.steupCEQJ;
        Game_Map.prototype.steupCEQJ = function(value, eid, reSetData, extraData) {
            if (shouldBlockFallCommonEvent(value, eid)) {
                flash('pit fall blocked');
                return;
            }
            return original.apply(this, arguments);
        };
        Game_Map.prototype.steupCEQJ._kngAntiFallWrapped = true;
    }

    installQjFallGuard();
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

    var _Game_BattlerBase_skillMpCost = Game_BattlerBase.prototype.skillMpCost;
    Game_BattlerBase.prototype.skillMpCost = function(skill) {
        if (isActorUnit(this) && state.infiniteMpTp) return 0;
        return _Game_BattlerBase_skillMpCost.call(this, skill);
    };

    var _Game_BattlerBase_skillTpCost = Game_BattlerBase.prototype.skillTpCost;
    Game_BattlerBase.prototype.skillTpCost = function(skill) {
        if (isActorUnit(this) && state.infiniteMpTp) return 0;
        return _Game_BattlerBase_skillTpCost.call(this, skill);
    };

    var _Game_BattlerBase_setMp = Game_BattlerBase.prototype.setMp;
    Game_BattlerBase.prototype.setMp = function(mp) {
        if (isActorUnit(this) && state.infiniteMpTp) mp = this.mmp;
        _Game_BattlerBase_setMp.call(this, mp);
    };

    var _Game_BattlerBase_setTp = Game_BattlerBase.prototype.setTp;
    Game_BattlerBase.prototype.setTp = function(tp) {
        if (isActorUnit(this) && state.infiniteMpTp) tp = this.maxTp();
        _Game_BattlerBase_setTp.call(this, tp);
    };

    var _Game_Battler_paySkillCost = Game_Battler.prototype.paySkillCost;
    Game_Battler.prototype.paySkillCost = function(skill) {
        if (isActorUnit(this) && state.infiniteMpTp) {
            this.setMp(this.mmp);
            this.setTp(this.maxTp());
            return;
        }
        _Game_Battler_paySkillCost.call(this, skill);
    };

    var _Game_Action_makeDamageValue = Game_Action.prototype.makeDamageValue;
    Game_Action.prototype.makeDamageValue = function(target, critical) {
        var value = _Game_Action_makeDamageValue.call(this, target, critical);
        var subject = this.subject();
        if (value > 0 && isActorUnit(subject) && isEnemyUnit(target)) {
            if (state.oneHit) value = Math.max(value, target.hp || target.mhp || 999999);
            else if (state.atk2) value *= 2;
        }
        return Math.max(0, Math.round(value));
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
            if (state.infiniteMpTp) {
                target.setMp(target.mmp);
                target.setTp(target.maxTp());
            }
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
            if (state.infiniteMpTp) {
                this.setMp(this.mmp);
                this.setTp(this.maxTp());
            }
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
