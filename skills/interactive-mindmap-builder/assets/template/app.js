(function () {
  'use strict';

  var STORAGE_VERSION = 1;
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var revealDelay = reducedMotion ? 0 : 260;
  var rawData = document.getElementById('mindmap-data');
  var data;

  try {
    data = JSON.parse(rawData ? rawData.textContent : '');
    assertRuntimeData(data);
  } catch (error) {
    renderFatalError(error);
    return;
  }

  var stage = document.getElementById('map-stage');
  var nodeLayer = document.getElementById('node-layer');
  var edgeLayer = document.getElementById('edge-layer');
  var liveStatus = document.getElementById('live-status');
  var nodesById = new Map(data.nodes.map(function (node) { return [node.id, node]; }));
  var children = new Map(data.nodes.map(function (node) { return [node.id, []]; }));
  var parents = new Map(data.nodes.map(function (node) { return [node.id, []]; }));
  data.edges.forEach(function (edge) {
    children.get(edge.source).push(edge.target);
    parents.get(edge.target).push(edge.source);
  });
  var rootId = data.nodes.find(function (node) { return parents.get(node.id).length === 0; }).id;
  var modules = data.modules || {};
  var storageKey = 'interactive-mindmap::' + (data.meta.storageKey || slug(data.meta.title) || 'map');
  var state = loadState();
  var layoutBucket = bucketForWidth(window.innerWidth);
  var nodeElements = new Map();
  var suppressClick = new WeakSet();
  var revealTimer = null;
  var beforePrintExpanded = null;

  applyDocumentMetadata();
  renderNodes();
  renderLegend();
  configureModules();
  restoreVisibility();
  applyPositions();
  wireDrag();
  wireToolbar();
  updateEdges(false);

  window.addEventListener('resize', handleResize);
  window.addEventListener('beforeprint', preparePrint);
  window.addEventListener('afterprint', restoreAfterPrint);

  function defaultState() {
    var checklist = {};
    checklistItems().forEach(function (item) {
      checklist[item.id] = { owner: '', due: '', option: item.options[0], amount: '', notes: '', done: false };
    });
    return {
      version: STORAGE_VERSION,
      expanded: [],
      selectedNode: '',
      selectedLoopStage: 0,
      positions: { desktop: {}, mobile: {} },
      checklist: checklist
    };
  }

  function loadState() {
    var fallback = defaultState();
    try {
      var parsed = JSON.parse(window.localStorage.getItem(storageKey) || 'null');
      if (!parsed || parsed.version !== STORAGE_VERSION || !Array.isArray(parsed.expanded)) return fallback;
      return {
        version: STORAGE_VERSION,
        expanded: parsed.expanded.filter(function (id) { return nodesById.has(id); }),
        selectedNode: nodesById.has(parsed.selectedNode) ? parsed.selectedNode : '',
        selectedLoopStage: Number.isInteger(parsed.selectedLoopStage) ? parsed.selectedLoopStage : 0,
        positions: normalizePositions(parsed.positions),
        checklist: normalizeChecklistState(parsed.checklist, fallback.checklist)
      };
    } catch (error) {
      return fallback;
    }
  }

  function saveState(message) {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(state));
    } catch (error) {
      announce('Local storage is unavailable; this view will not persist after refresh.');
      return;
    }
    if (message) announce(message);
  }

  function applyDocumentMetadata() {
    document.documentElement.lang = data.meta.language || 'en';
    document.title = data.meta.title;
    document.getElementById('page-title').textContent = data.meta.title;
    document.getElementById('page-subtitle').textContent = data.meta.subtitle || '';
    document.getElementById('eyebrow').textContent = data.meta.eyebrow || 'INTERACTIVE MINDMAP';
    var theme = data.theme || {};
    ['paper', 'ink', 'red', 'blue'].forEach(function (name) {
      if (/^#[0-9a-f]{6}$/i.test(theme[name] || '')) document.documentElement.style.setProperty('--' + name, theme[name]);
    });
  }

  function renderNodes() {
    data.nodes.forEach(function (node) {
      var element = node.href ? document.createElement('a') : document.createElement('button');
      if (node.href) {
        element.href = node.href;
        element.target = '_blank';
        element.rel = 'noopener noreferrer';
        element.draggable = false;
      } else {
        element.type = 'button';
      }
      element.className = 'map-node tone-' + (node.tone || 'ink');
      if (node.id === rootId) element.classList.add('root-node');
      element.dataset.node = node.id;
      element.hidden = true;

      var copy = document.createElement('span');
      copy.className = 'node-copy';
      var label = document.createElement('span');
      label.textContent = node.label;
      copy.appendChild(label);
      if (node.note) {
        var note = document.createElement('small');
        note.textContent = node.note;
        copy.appendChild(note);
      }
      element.appendChild(copy);
      if (children.get(node.id).length) {
        element.setAttribute('aria-expanded', 'false');
        var cue = document.createElement('span');
        cue.className = 'expand-cue';
        cue.setAttribute('aria-hidden', 'true');
        cue.textContent = '›';
        element.appendChild(cue);
      }

      element.addEventListener('click', function (event) {
        if (suppressClick.has(element)) {
          event.preventDefault();
          return;
        }
        selectNode(node.id, true);
        if (children.get(node.id).length) {
          event.preventDefault();
          toggleNode(node.id);
        }
      });
      nodeLayer.appendChild(element);
      nodeElements.set(node.id, element);
    });
  }

  function restoreVisibility() {
    var visible = computeVisible(state.expanded);
    nodeElements.forEach(function (element, id) {
      element.hidden = !visible.has(id);
      element.setAttribute('aria-expanded', String(state.expanded.includes(id)));
    });
    if (state.selectedNode && visible.has(state.selectedNode)) selectNode(state.selectedNode, false);
  }

  function computeVisible(expanded) {
    var visible = new Set([rootId]);
    data.nodes.forEach(function (node) { if (node.initiallyVisible) visible.add(node.id); });
    var changed = true;
    while (changed) {
      changed = false;
      expanded.forEach(function (parentId) {
        if (!visible.has(parentId)) return;
        children.get(parentId).forEach(function (childId) {
          if (!visible.has(childId)) {
            visible.add(childId);
            changed = true;
          }
        });
      });
    }
    return visible;
  }

  function toggleNode(id) {
    window.clearTimeout(revealTimer);
    var expanded = state.expanded.includes(id);
    if (expanded) {
      state.expanded = state.expanded.filter(function (item) { return item !== id && !isDescendantOf(item, id); });
      restoreVisibility();
      updateEdges(false);
      saveState('Collapsed ' + nodesById.get(id).label + '.');
      return;
    }

    state.expanded.push(id);
    nodeElements.get(id).setAttribute('aria-expanded', 'true');
    var targets = children.get(id).filter(function (childId) { return nodeElements.get(childId).hidden; });
    updateEdges(true, new Set(targets));
    revealTimer = window.setTimeout(function () {
      targets.forEach(function (targetId) {
        var target = nodeElements.get(targetId);
        target.hidden = false;
        target.classList.remove('is-revealing');
        void target.offsetWidth;
        target.classList.add('is-revealing');
      });
      updateEdges(false);
      announce('Revealed the direct children of ' + nodesById.get(id).label + '.');
    }, revealDelay);
    saveState();
  }

  function isDescendantOf(candidate, ancestor) {
    var queue = children.get(ancestor).slice();
    var seen = new Set();
    while (queue.length) {
      var current = queue.shift();
      if (current === candidate) return true;
      if (seen.has(current)) continue;
      seen.add(current);
      children.get(current).forEach(function (item) { queue.push(item); });
    }
    return false;
  }

  function updateEdges(animate, pendingTargets) {
    var stageRect = stage.getBoundingClientRect();
    edgeLayer.setAttribute('viewBox', '0 0 ' + Math.max(1, stageRect.width) + ' ' + Math.max(1, stageRect.height));
    while (edgeLayer.firstChild) edgeLayer.removeChild(edgeLayer.firstChild);
    data.edges.forEach(function (edge) {
      var sourceElement = nodeElements.get(edge.source);
      var targetElement = nodeElements.get(edge.target);
      var targetPending = pendingTargets && pendingTargets.has(edge.target);
      if (sourceElement.hidden || (targetElement.hidden && !targetPending)) return;
      var start = nodePoint(edge.source, stageRect, false);
      var end = nodePoint(edge.target, stageRect, targetPending);
      var bend = Math.max(32, Math.abs(end.x - start.x) * .45);
      var direction = end.x >= start.x ? 1 : -1;
      var path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', 'M ' + start.x + ' ' + start.y + ' C ' + (start.x + bend * direction) + ' ' + start.y + ', ' + (end.x - bend * direction) + ' ' + end.y + ', ' + end.x + ' ' + end.y);
      path.setAttribute('pathLength', '1');
      path.classList.add('edge');
      var tone = edge.conditional ? 'conditional' : (edge.tone || nodesById.get(edge.target).tone || 'ink');
      if (tone !== 'ink') path.classList.add(tone);
      if (animate && targetPending) path.classList.add('is-growing');
      edgeLayer.appendChild(path);
    });
  }

  function nodePoint(id, stageRect, forceDataPosition) {
    var element = nodeElements.get(id);
    if (!forceDataPosition && !element.hidden) {
      var rect = element.getBoundingClientRect();
      return { x: rect.left + rect.width / 2 - stageRect.left, y: rect.top + rect.height / 2 - stageRect.top };
    }
    var position = savedOrBasePosition(id);
    return { x: position.x / 100 * stageRect.width, y: position.y / 100 * stageRect.height };
  }

  function savedOrBasePosition(id) {
    return state.positions[layoutBucket][id] || nodesById.get(id).position[layoutBucket];
  }

  function applyPositions() {
    nodeElements.forEach(function (element, id) {
      var point = savedOrBasePosition(id);
      element.style.left = point.x + '%';
      element.style.top = point.y + '%';
    });
  }

  function wireDrag() {
    nodeElements.forEach(function (element, id) {
      var drag = null;
      element.addEventListener('dragstart', function (event) { event.preventDefault(); });
      element.addEventListener('pointerdown', function (event) {
        if (event.pointerType === 'mouse' && event.button !== 0) return;
        var stageRect = stage.getBoundingClientRect();
        var nodeRect = element.getBoundingClientRect();
        drag = {
          pointerId: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          originX: nodeRect.left + nodeRect.width / 2 - stageRect.left,
          originY: nodeRect.top + nodeRect.height / 2 - stageRect.top,
          moved: false
        };
        element.setPointerCapture(event.pointerId);
      });
      element.addEventListener('pointermove', function (event) {
        if (!drag || drag.pointerId !== event.pointerId) return;
        if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) > 6) {
          drag.moved = true;
          element.classList.add('is-dragging');
        }
        if (!drag.moved) return;
        event.preventDefault();
        var stageRect = stage.getBoundingClientRect();
        var nodeRect = element.getBoundingClientRect();
        var x = clamp(drag.originX + event.clientX - drag.startX, nodeRect.width / 2, stageRect.width - nodeRect.width / 2);
        var y = clamp(drag.originY + event.clientY - drag.startY, nodeRect.height / 2, stageRect.height - nodeRect.height / 2);
        element.style.left = x / stageRect.width * 100 + '%';
        element.style.top = y / stageRect.height * 100 + '%';
        updateEdges(false);
      });
      function finish(event) {
        if (!drag || drag.pointerId !== event.pointerId) return;
        if (element.hasPointerCapture(event.pointerId)) element.releasePointerCapture(event.pointerId);
        if (drag.moved) {
          suppressClick.add(element);
          window.setTimeout(function () { suppressClick.delete(element); }, 0);
          element.classList.remove('is-dragging');
          var stageRect = stage.getBoundingClientRect();
          var nodeRect = element.getBoundingClientRect();
          state.positions[layoutBucket][id] = {
            x: (nodeRect.left + nodeRect.width / 2 - stageRect.left) / stageRect.width * 100,
            y: (nodeRect.top + nodeRect.height / 2 - stageRect.top) / stageRect.height * 100
          };
          saveState('Saved the new node position.');
        }
        drag = null;
      }
      element.addEventListener('pointerup', finish);
      element.addEventListener('pointercancel', finish);
    });
  }

  function configureModules() {
    var hasDetails = Boolean(modules.details && modules.details.enabled);
    var hasLoop = Boolean(modules.loop && modules.loop.enabled);
    var hasChecklist = Boolean(modules.checklist && modules.checklist.enabled);
    var inspector = document.getElementById('inspector');
    var enabled = hasDetails || hasLoop || hasChecklist;
    inspector.hidden = !enabled;
    document.getElementById('workspace').classList.toggle('map-only', !enabled);
    document.getElementById('export-button').hidden = !modules.exportMarkdown;
    document.getElementById('print-button').hidden = !modules.print;
    if (hasLoop) renderLoop();
    if (hasChecklist) renderChecklist();
  }

  function selectNode(id, focusDetail) {
    state.selectedNode = id;
    nodeElements.forEach(function (element, nodeId) { element.classList.toggle('is-selected', nodeId === id); });
    var node = nodesById.get(id);
    var detailPanel = document.getElementById('detail-panel');
    var hasDetail = Boolean(modules.details && modules.details.enabled && node.detail);
    detailPanel.hidden = !hasDetail;
    if (hasDetail) {
      document.getElementById('detail-kicker').textContent = node.detail.kicker || 'NODE DETAIL';
      document.getElementById('detail-title').textContent = node.detail.title || node.label;
      document.getElementById('detail-body').textContent = node.detail.body || '';
    }
    var loopActive = Boolean(modules.loop && modules.loop.enabled && (modules.loop.triggerNodeIds || []).includes(id));
    document.getElementById('loop-panel').hidden = !loopActive;
    document.getElementById('empty-detail').hidden = hasDetail || loopActive || checklistItems().length > 0;
    if (focusDetail && hasDetail) detailPanel.focus({ preventScroll: true });
    saveState();
  }

  function renderLoop() {
    var loop = modules.loop;
    var stages = loop.stages;
    document.getElementById('loop-title').textContent = loop.title || 'Process loop';
    var container = document.getElementById('loop-stage-buttons');
    stages.forEach(function (stageData, index) {
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'loop-stage-button';
      button.style.setProperty('--angle', (index / stages.length * 360) + 'deg');
      button.textContent = stageData.code;
      button.setAttribute('aria-label', stageData.code + ': ' + stageData.title);
      button.addEventListener('click', function () { showLoopStage(index, true); });
      container.appendChild(button);
    });
    showLoopStage(clamp(state.selectedLoopStage, 0, stages.length - 1), false);
  }

  function showLoopStage(index, focus) {
    var stages = modules.loop.stages;
    state.selectedLoopStage = index;
    Array.from(document.querySelectorAll('.loop-stage-button')).forEach(function (button, buttonIndex) {
      button.setAttribute('aria-pressed', String(buttonIndex === index));
    });
    var detail = document.getElementById('loop-stage-detail');
    while (detail.firstChild) detail.removeChild(detail.firstChild);
    var title = document.createElement('strong');
    title.textContent = stages[index].code + ' · ' + stages[index].title;
    var body = document.createElement('p');
    body.textContent = stages[index].body;
    detail.append(title, body);
    if (focus) detail.focus({ preventScroll: true });
    saveState();
  }

  function renderChecklist() {
    var panel = document.getElementById('checklist-panel');
    panel.hidden = false;
    var container = document.getElementById('checklist-items');
    checklistItems().forEach(function (item, index) {
      var form = document.createElement('form');
      form.className = 'checklist-card';
      form.dataset.checklist = item.id;
      var head = document.createElement('div');
      head.className = 'checklist-head';
      var marker = document.createElement('span');
      marker.textContent = 'DECISION ' + String(index + 1).padStart(2, '0');
      var question = document.createElement('h4');
      question.textContent = item.question;
      head.append(marker, question);
      form.appendChild(head);
      addTextField(form, 'Owner', 'owner', 'text');
      addTextField(form, 'Due date', 'due', 'date');
      addSelectField(form, 'Selected option', 'option', item.options);
      addTextField(form, 'Amount / budget', 'amount', 'text');
      addTextArea(form, 'Notes', 'notes');
      addCheckbox(form, 'Completed', 'done');
      form.addEventListener('input', function () { saveChecklistForm(form); });
      form.addEventListener('change', function () { saveChecklistForm(form); });
      container.appendChild(form);
      restoreChecklistForm(form);
    });
  }

  function addTextField(form, labelText, name, type) {
    var label = document.createElement('label');
    label.appendChild(document.createTextNode(labelText));
    var input = document.createElement('input');
    input.type = type;
    input.name = name;
    label.appendChild(input);
    form.appendChild(label);
  }

  function addSelectField(form, labelText, name, options) {
    var label = document.createElement('label');
    label.appendChild(document.createTextNode(labelText));
    var select = document.createElement('select');
    select.name = name;
    options.forEach(function (value) {
      var option = document.createElement('option');
      option.textContent = value;
      select.appendChild(option);
    });
    label.appendChild(select);
    form.appendChild(label);
  }

  function addTextArea(form, labelText, name) {
    var label = document.createElement('label');
    label.className = 'full';
    label.appendChild(document.createTextNode(labelText));
    var textarea = document.createElement('textarea');
    textarea.name = name;
    textarea.rows = 3;
    label.appendChild(textarea);
    form.appendChild(label);
  }

  function addCheckbox(form, labelText, name) {
    var label = document.createElement('label');
    label.className = 'completion full';
    var input = document.createElement('input');
    input.type = 'checkbox';
    input.name = name;
    label.append(input, document.createTextNode(labelText));
    form.appendChild(label);
  }

  function restoreChecklistForm(form) {
    var values = state.checklist[form.dataset.checklist];
    if (!values) return;
    Array.from(form.elements).forEach(function (field) {
      if (!field.name) return;
      if (field.type === 'checkbox') field.checked = Boolean(values[field.name]);
      else field.value = values[field.name] == null ? '' : values[field.name];
    });
  }

  function saveChecklistForm(form) {
    var values = {};
    Array.from(form.elements).forEach(function (field) {
      if (!field.name) return;
      values[field.name] = field.type === 'checkbox' ? field.checked : field.value;
    });
    state.checklist[form.dataset.checklist] = values;
    saveState('Decision state saved.');
  }

  function wireToolbar() {
    document.getElementById('reset-button').addEventListener('click', function () {
      if (!window.confirm('Reset expanded branches, node positions, and decision entries?')) return;
      window.localStorage.removeItem(storageKey);
      window.location.reload();
    });
    document.getElementById('export-button').addEventListener('click', exportMarkdown);
    document.getElementById('print-button').addEventListener('click', function () { window.print(); });
  }

  function exportMarkdown() {
    var lines = ['# ' + data.meta.title, '', data.meta.subtitle || '', '', '## Map', ''];
    appendOutline(rootId, 0, lines, new Set());
    if (checklistItems().length) {
      lines.push('', '## Decisions', '');
      checklistItems().forEach(function (item) {
        var value = state.checklist[item.id] || {};
        lines.push('### ' + item.question, '');
        lines.push('- Owner: ' + (value.owner || 'Unassigned'));
        lines.push('- Due: ' + (value.due || 'Unscheduled'));
        lines.push('- Option: ' + (value.option || item.options[0]));
        lines.push('- Amount / budget: ' + (value.amount || 'Not entered'));
        lines.push('- Completed: ' + (value.done ? 'Yes' : 'No'));
        lines.push('- Notes: ' + (value.notes || ''));
        lines.push('');
      });
    }
    var blob = new Blob([lines.join('\n')], { type: 'text/markdown;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = (slug(data.meta.title) || 'mindmap') + '.md';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 0);
    announce('Markdown export created.');
  }

  function appendOutline(id, depth, lines, path) {
    if (path.has(id)) return;
    var nextPath = new Set(path);
    nextPath.add(id);
    var node = nodesById.get(id);
    lines.push(new Array(depth * 2 + 1).join(' ') + '- ' + node.label + (node.note ? ' — ' + node.note : ''));
    children.get(id).forEach(function (childId) { appendOutline(childId, depth + 1, lines, nextPath); });
  }

  function preparePrint() {
    beforePrintExpanded = state.expanded.slice();
    state.expanded = data.nodes.filter(function (node) { return children.get(node.id).length; }).map(function (node) { return node.id; });
    restoreVisibility();
    updateEdges(false);
    buildPrintSummary();
  }

  function restoreAfterPrint() {
    if (!beforePrintExpanded) return;
    state.expanded = beforePrintExpanded;
    beforePrintExpanded = null;
    restoreVisibility();
    updateEdges(false);
  }

  function buildPrintSummary() {
    var summary = document.getElementById('print-summary');
    while (summary.firstChild) summary.removeChild(summary.firstChild);
    var title = document.createElement('h2');
    title.textContent = data.meta.title + ' — summary';
    summary.appendChild(title);
    var pre = document.createElement('pre');
    var lines = [];
    appendOutline(rootId, 0, lines, new Set());
    pre.textContent = lines.join('\n');
    summary.appendChild(pre);
  }

  function renderLegend() {
    var tones = new Set(data.nodes.map(function (node) { return node.tone || 'ink'; }));
    var labels = { ink: 'Other node', red: 'Red emphasis', blue: 'Blue emphasis', conditional: 'Conditional path' };
    var legend = document.getElementById('legend');
    ['red', 'blue', 'conditional', 'ink'].forEach(function (tone) {
      if (!tones.has(tone)) return;
      var item = document.createElement('span');
      var ring = document.createElement('i');
      ring.className = 'legend-ring ' + tone;
      item.append(ring, document.createTextNode(labels[tone]));
      legend.appendChild(item);
    });
  }

  function handleResize() {
    var next = bucketForWidth(window.innerWidth);
    if (next !== layoutBucket) {
      layoutBucket = next;
      applyPositions();
    }
    updateEdges(false);
  }

  function checklistItems() {
    return modules.checklist && modules.checklist.enabled && Array.isArray(modules.checklist.items) ? modules.checklist.items : [];
  }

  function normalizePositions(value) {
    var normalized = { desktop: {}, mobile: {} };
    if (!value || typeof value !== 'object') return normalized;
    ['desktop', 'mobile'].forEach(function (bucket) {
      var source = value[bucket];
      if (!source || typeof source !== 'object') return;
      Object.keys(source).forEach(function (id) {
        var point = source[id];
        if (!nodesById.has(id) || !point || typeof point !== 'object') return;
        if (Number.isFinite(point.x) && Number.isFinite(point.y)) normalized[bucket][id] = { x: clamp(point.x, 0, 100), y: clamp(point.y, 0, 100) };
      });
    });
    return normalized;
  }

  function normalizeChecklistState(value, fallback) {
    var result = {};
    Object.keys(fallback).forEach(function (id) {
      var source = value && typeof value[id] === 'object' ? value[id] : {};
      result[id] = {
        owner: typeof source.owner === 'string' ? source.owner : '',
        due: typeof source.due === 'string' ? source.due : '',
        option: typeof source.option === 'string' ? source.option : fallback[id].option,
        amount: typeof source.amount === 'string' ? source.amount : '',
        notes: typeof source.notes === 'string' ? source.notes : '',
        done: Boolean(source.done)
      };
    });
    return result;
  }

  function assertRuntimeData(value) {
    if (!value || value.version !== 1 || !value.meta || !value.meta.title || !Array.isArray(value.nodes) || !value.nodes.length || !Array.isArray(value.edges)) {
      throw new Error('The embedded mindmap data is missing or invalid.');
    }
  }

  function renderFatalError(error) {
    while (document.body.firstChild) document.body.removeChild(document.body.firstChild);
    var main = document.createElement('main');
    main.className = 'noscript-message';
    var title = document.createElement('h1');
    title.textContent = 'Mindmap could not load';
    var message = document.createElement('p');
    message.textContent = error && error.message ? error.message : 'Unknown data error.';
    main.append(title, message);
    document.body.appendChild(main);
  }

  function announce(message) {
    liveStatus.textContent = '';
    window.setTimeout(function () { liveStatus.textContent = message; }, 10);
  }

  function bucketForWidth(width) { return width <= 900 ? 'mobile' : 'desktop'; }
  function clamp(value, minimum, maximum) { return Math.min(maximum, Math.max(minimum, value)); }
  function slug(value) { return String(value || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
}());
