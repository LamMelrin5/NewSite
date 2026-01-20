(() => {
  const onReady = (fn) => {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn, { once: true });
    } else {
      fn();
    }
  };

  onReady(() => {
    const $ = (id) => document.getElementById(id);

    // If this script loads on the wrong page, exit quietly.
    if (!$("bOpps") || !$("kScenarioDay")) return;

    const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

    const toNum = (v, fallback = 0) => {
      const n = Number(v);
      return Number.isFinite(n) ? n : fallback;
    };

    const fmtGBP = (n) => {
      const x = toNum(n, 0);
      if (!Number.isFinite(x) || x === 0) return '£0';
      try {
        return new Intl.NumberFormat('en-GB', {
          style: 'currency',
          currency: 'GBP',
          maximumFractionDigits: 0,
        }).format(x);
      } catch {
        return '£' + Math.round(x).toLocaleString('en-GB');
      }
    };

    const fmtSignedGBP = (n) => {
      const x = toNum(n, 0);
      const sign = x > 0 ? '+' : x < 0 ? '-' : '';
      return sign ? `${sign}${fmtGBP(Math.abs(x))}` : fmtGBP(0);
    };

    // Baseline inputs (number + range)
    const b = {
      opps: { n: $("bOpps"), r: $("bOppsR") },
      deal: { n: $("bDeal"), r: $("bDealR") },
      win: { n: $("bWin"), r: $("bWinR") },
      cycle: { n: $("bCycle"), r: $("bCycleR") },
    };

    // Modelling levers (deltas)
    const d = {
      opps: $("dOpps"),
      deal: $("dDeal"),
      win: $("dWin"),
      cycle: $("dCycle"),
    };

    const pills = {
      opps: $("pillOpps"),
      deal: $("pillDeal"),
      win: $("pillWin"),
      cycle: $("pillCycle"),
    };

    const scenarioText = {
      opps: $("sOpps"),
      deal: $("sDeal"),
      win: $("sWin"),
      cycle: $("sCycle"),
    };

    const k = {
      baseDay: $("kBaseDay"),
      scenarioDay: $("kScenarioDay"),
      scenarioMonth: $("kScenarioMonth"),
      scenarioYear: $("kScenarioYear"),
      uplift: $("kUplift"),
      score: $("svScore"),
      scoreBar: $("svScoreBar"),
      levels: $("svLevels"),
      tipText: $("svTipText"),
      tipSub: $("svTipSub"),
    };

    const btn = {
      exampleTop: $("useExample"),
      example: $("svExample"),
      resetAll: $("svResetAll"),
      resetModel: $("svResetModel"),
      quick: $("svQuick"),
    };

    const velocityPerDay = ({ opps, deal, win, cycle }) => {
      const w = clamp(toNum(win, 0), 0, 100) / 100;
      const c = Math.max(1, Math.round(toNum(cycle, 1)));
      const o = Math.max(0, toNum(opps, 0));
      const dv = Math.max(0, toNum(deal, 0));
      return (o * dv * w) / c;
    };

    const readBaseline = () => ({
      opps: Math.max(0, Math.round(toNum(b.opps.n.value, 0))),
      deal: Math.max(0, Math.round(toNum(b.deal.n.value, 0))),
      win: clamp(Math.round(toNum(b.win.n.value, 0)), 0, 100),
      cycle: Math.max(1, Math.round(toNum(b.cycle.n.value, 1))),
    });

    const buildScenario = (base) => {
      const oppsPct = clamp(toNum(d.opps?.value, 0), 0, 100);
      const dealPct = clamp(toNum(d.deal?.value, 0), 0, 100);
      const winPts = clamp(toNum(d.win?.value, 0), 0, 30);
      const cyclePct = clamp(toNum(d.cycle?.value, 0), 0, 60);

      const opps = Math.max(0, Math.round(base.opps * (1 + oppsPct / 100)));
      const deal = Math.max(0, Math.round(base.deal * (1 + dealPct / 100)));
      const win = clamp(Math.round(base.win + winPts), 0, 100);
      const cycle = Math.max(1, Math.round(base.cycle * (1 - cyclePct / 100)));

      return { opps, deal, win, cycle, deltas: { oppsPct, dealPct, winPts, cyclePct } };
    };

    const setLevels = (score) => {
      if (!k.levels) return;
      const badges = Array.from(k.levels.querySelectorAll('.badge'));
      badges.forEach((x) => x.classList.remove('active'));

      let active = 'starter';
      if (score >= 80) active = 'elite';
      else if (score >= 65) active = 'leader';
      else if (score >= 50) active = 'accelerator';
      else if (score >= 35) active = 'builder';

      const target = badges.find((x) => x.getAttribute('data-lvl') === active);
      if (target) target.classList.add('active');
    };

    const bestNextLever = (base) => {
      const tests = [
        { label: 'Increase opportunities by 10%', apply: (b0) => ({ ...b0, opps: Math.round(b0.opps * 1.10) }) },
        { label: 'Increase deal value by 10%', apply: (b0) => ({ ...b0, deal: Math.round(b0.deal * 1.10) }) },
        { label: 'Increase win rate by 5 points', apply: (b0) => ({ ...b0, win: clamp(b0.win + 5, 0, 100) }) },
        { label: 'Reduce sales cycle by 10%', apply: (b0) => ({ ...b0, cycle: Math.max(1, Math.round(b0.cycle * 0.90)) }) },
      ];

      const baseV = velocityPerDay(base);
      const scored = tests
        .map((t) => ({ ...t, gain: velocityPerDay(t.apply(base)) - baseV }))
        .sort((a, b) => b.gain - a.gain);

      return scored[0];
    };

    // Keep number + slider in sync.
    const syncPair = (numEl, rangeEl, onChange) => {
      if (!numEl || !rangeEl) return;

      const pushToRange = () => {
        const v = toNum(numEl.value, 0);
        const min = toNum(rangeEl.min, 0);
        const max = toNum(rangeEl.max, 100);
        rangeEl.value = String(clamp(v, min, max));
      };

      const pushToNum = () => {
        numEl.value = rangeEl.value;
      };

      // Sync both ways, then trigger recompute.
      const handleNum = () => {
        pushToRange();
        onChange();
      };
      const handleRange = () => {
        pushToNum();
        onChange();
      };

      numEl.addEventListener('input', handleNum);
      numEl.addEventListener('change', handleNum);
      rangeEl.addEventListener('input', handleRange);
      rangeEl.addEventListener('change', handleRange);

      pushToRange();
    };

    // Baseline snapshot. Updated automatically.
    let baselineSnapshot = readBaseline();

    const update = () => {
      baselineSnapshot = readBaseline();

      const base = baselineSnapshot;
      const scenario = buildScenario(base);

      // Pills
      if (pills.opps) pills.opps.textContent = `+${scenario.deltas.oppsPct}%`;
      if (pills.deal) pills.deal.textContent = `+${scenario.deltas.dealPct}%`;
      if (pills.win) pills.win.textContent = `+${scenario.deltas.winPts} pts`;
      if (pills.cycle) pills.cycle.textContent = `-${scenario.deltas.cyclePct}%`;

      // Scenario values
      if (scenarioText.opps) scenarioText.opps.textContent = String(scenario.opps);
      if (scenarioText.deal) scenarioText.deal.textContent = fmtGBP(scenario.deal);
      if (scenarioText.win) scenarioText.win.textContent = `${scenario.win}%`;
      if (scenarioText.cycle) scenarioText.cycle.textContent = `${scenario.cycle} days`;

      const basePerDay = velocityPerDay(base);
      const scenarioPerDay = velocityPerDay(scenario);

      if (k.baseDay) k.baseDay.textContent = fmtGBP(basePerDay);
      if (k.scenarioDay) k.scenarioDay.textContent = fmtGBP(scenarioPerDay);
      if (k.scenarioMonth) k.scenarioMonth.textContent = fmtGBP(scenarioPerDay * 30);
      if (k.scenarioYear) k.scenarioYear.textContent = fmtGBP(scenarioPerDay * 365);

      const upliftPerDay = scenarioPerDay - basePerDay;
      const upliftPct = basePerDay > 0 ? Math.round((upliftPerDay / basePerDay) * 100) : (scenarioPerDay > 0 ? 100 : 0);
      const upliftSign = upliftPct >= 0 ? '+' : '';

      if (k.uplift) {
        k.uplift.textContent = `${upliftSign}${upliftPct}% vs baseline (${fmtSignedGBP(upliftPerDay)} per day)`;
      }

      // Momentum indicator (uplift only, for modelling)
      const score = clamp(Math.round(40 + upliftPct * 0.6), 0, 100);
      if (k.score) k.score.textContent = String(score);
      if (k.scoreBar) k.scoreBar.style.setProperty('--p', `${score}%`);
      setLevels(score);

      // Tip
      const tip = bestNextLever(base);
      if (tip && k.tipText && k.tipSub) {
        k.tipText.textContent = `${tip.label}.`;
        k.tipSub.textContent = `That change would increase velocity by around ${fmtGBP(tip.gain)} per day.`;
      }
    };

    // Wire up baseline sync
    syncPair(b.opps.n, b.opps.r, update);
    syncPair(b.deal.n, b.deal.r, update);
    syncPair(b.win.n, b.win.r, update);
    syncPair(b.cycle.n, b.cycle.r, update);

    // Modelling levers
    Object.values(d).forEach((el) => {
      if (!el) return;
      el.addEventListener('input', update);
      el.addEventListener('change', update);
    });

    const setExample = () => {
      // Baseline example
      b.opps.n.value = 25; b.opps.r.value = 25;
      b.deal.n.value = 12000; b.deal.r.value = 12000;
      b.win.n.value = 25; b.win.r.value = 25;
      b.cycle.n.value = 45; b.cycle.r.value = 45;

      // Reset modelling
      if (d.opps) d.opps.value = 0;
      if (d.deal) d.deal.value = 0;
      if (d.win) d.win.value = 0;
      if (d.cycle) d.cycle.value = 0;

      update();
    };

    const resetModel = () => {
      if (d.opps) d.opps.value = 0;
      if (d.deal) d.deal.value = 0;
      if (d.win) d.win.value = 0;
      if (d.cycle) d.cycle.value = 0;
      update();
    };

    const quickWins = () => {
      // Simple starter improvements
      if (d.cycle) d.cycle.value = 10; // reduce by 10%
      if (d.win) d.win.value = 5;      // +5 points
      if (d.opps) d.opps.value = 10;    // +10%
      if (d.deal) d.deal.value = 0;
      update();

      const tip = document.querySelector('.sv-tip');
      if (tip) tip.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    // Buttons
    if (btn.example) btn.example.addEventListener('click', setExample);
    if (btn.exampleTop) btn.exampleTop.addEventListener('click', setExample);
    if (btn.resetAll) btn.resetAll.addEventListener('click', setExample);
    if (btn.resetModel) btn.resetModel.addEventListener('click', resetModel);
    if (btn.quick) btn.quick.addEventListener('click', quickWins);

    // Initial render
    update();
  });
})();
