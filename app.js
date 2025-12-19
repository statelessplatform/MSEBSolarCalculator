(function() {
    'use strict';

    const TARIFF_SLABS = [
        { min: 0, max: 100, rate: 6.25 },
        { min: 101, max: 300, rate: 13.07 },
        { min: 301, max: 500, rate: 17.35 },
        { min: 501, max: 100000, rate: 19.65 }
    ];

    const ELECTRICITY_DUTY = 0.16;
    const KOKU_RATE_YEAR1 = 7.50;
    const MSEDCL_INCREASE = 0.03;
    const KOKU_DECREASE = -0.03;
    const DEGRADATION = -0.01;

    let debounceTimer = null;

    function sanitizeInput(input) {
        return String(input).replace(/[<>&'"]/g, function(c) {
            return {'<':'&lt;', '>':'&gt;', '&':'&amp;', "'":"&apos;", '"':'&quot;'}[c];
        });
    }

    function calculateBill(monthlyUnits) {
        let remainingUnits = monthlyUnits;
        let totalBill = 0;
        const breakdown = [];

        for (const slab of TARIFF_SLABS) {
            if (remainingUnits <= 0) break;

            const slabSize = slab.max - slab.min;
            const unitsInSlab = Math.min(remainingUnits, slabSize);
            const slabBill = unitsInSlab * slab.rate;

            breakdown.push({
                range: slab.min === 0 ? '1-' + slab.max : (slab.min + 1) + '-' + slab.max,
                rate: slab.rate,
                units: unitsInSlab,
                amount: slabBill
            });

            totalBill += slabBill;
            remainingUnits -= unitsInSlab;
        }

        const duty = totalBill * ELECTRICITY_DUTY;
        const finalBill = totalBill + duty;

        return { finalBill: finalBill, breakdown: breakdown, duty: duty };
    }

    function calculate20YearSavings(annualUnits, avgRate) {
        let totalSavings = 0;
        let msedclRate = avgRate;
        let kokuRate = KOKU_RATE_YEAR1;
        let units = annualUnits;

        for (let year = 0; year < 20; year++) {
            const savingsPerUnit = msedclRate - kokuRate;
            totalSavings += savingsPerUnit * units;

            msedclRate *= (1 + MSEDCL_INCREASE);
            kokuRate *= (1 + KOKU_DECREASE);
            units *= (1 + DEGRADATION);
        }

        return totalSavings;
    }

    function performCalculation() {
        const monthIds = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
        const monthlyValues = monthIds.map(function(id) {
            const value = parseFloat(document.getElementById(id).value) || 0;
            return Math.max(0, value);
        });

        const totalAnnual = monthlyValues.reduce(function(a, b) { return a + b; }, 0);
        const avgMonthly = totalAnnual / 12;

        if (avgMonthly === 0) {
            document.getElementById('avgConsumption').textContent = '0';
            document.getElementById('currentBill').textContent = '₹0';
            document.getElementById('vnmCost').textContent = '₹0';
            document.getElementById('monthlySavings').textContent = '₹0';
            document.getElementById('annualSavings').textContent = '₹0';
            document.getElementById('annualPrepaid').textContent = '0';
            document.getElementById('twentyYearSavings').textContent = '₹0';
            document.getElementById('slabBreakdown').innerHTML = '';
            return;
        }

        const billResult = calculateBill(avgMonthly);
        const finalBill = billResult.finalBill;
        const breakdown = billResult.breakdown;
        const duty = billResult.duty;
        
        const avgRate = finalBill / avgMonthly;
        const vnmCost = avgMonthly * KOKU_RATE_YEAR1;
        const monthlySavings = finalBill - vnmCost;
        const annualSavings = monthlySavings * 12;
        const annualPrepaid = avgMonthly * 12 * KOKU_RATE_YEAR1;
        const twentyYearSavings = calculate20YearSavings(totalAnnual, avgRate);

        document.getElementById('avgConsumption').textContent = Math.round(avgMonthly);
        document.getElementById('currentBill').textContent = '₹' + Math.round(finalBill).toLocaleString('en-IN');
        document.getElementById('vnmCost').textContent = '₹' + Math.round(vnmCost).toLocaleString('en-IN');
        document.getElementById('monthlySavings').textContent = '₹' + Math.round(monthlySavings).toLocaleString('en-IN');
        document.getElementById('annualSavings').textContent = '₹' + Math.round(annualSavings).toLocaleString('en-IN');
        document.getElementById('annualPrepaid').textContent = Math.round(annualPrepaid).toLocaleString('en-IN');
        document.getElementById('twentyYearSavings').textContent = '₹' + Math.round(twentyYearSavings).toLocaleString('en-IN');

        const tbody = document.getElementById('slabBreakdown');
        tbody.innerHTML = '';
        
        breakdown.forEach(function(slab) {
            const row = tbody.insertRow();
            row.innerHTML = '<td>' + sanitizeInput(slab.range) + '</td>' +
                           '<td>₹' + slab.rate.toFixed(2) + '</td>' +
                           '<td>' + Math.round(slab.units) + '</td>' +
                           '<td>₹' + Math.round(slab.amount).toLocaleString('en-IN') + '</td>';
        });

        const dutyRow = tbody.insertRow();
        dutyRow.innerHTML = '<td colspan="3"><strong>Electricity Duty (16%)</strong></td>' +
                           '<td><strong>₹' + Math.round(duty).toLocaleString('en-IN') + '</strong></td>';
    }

    function handleAutoFill() {
        const avgValue = parseFloat(document.getElementById('avgUnits').value) || 0;
        if (avgValue > 0) {
            const monthInputs = document.querySelectorAll('[data-month]');
            monthInputs.forEach(function(input) {
                input.value = avgValue;
            });
            performCalculation();
        }
    }

    function debouncedCalculation() {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(performCalculation, 300);
    }

    document.addEventListener('input', function(e) {
        if (e.target.matches('[data-month]')) {
            debouncedCalculation();
        } else if (e.target.matches('[data-autofill]')) {
            clearTimeout(debounceTimer);
            debounceTimer = setTimeout(handleAutoFill, 500);
        }
    });

    document.addEventListener('click', function(e) {
        const target = e.target.closest('[data-action]');
        if (target) {
            const action = target.dataset.action;
            
            if (action === 'guide') {
                document.getElementById('guideModal').showModal();
            } else if (action === 'closeModal') {
                document.getElementById('guideModal').close();
            }
        }

        const collapseTarget = e.target.closest('[data-collapse]');
        if (collapseTarget) {
            const collapseId = collapseTarget.dataset.collapse;
            const content = document.getElementById(collapseId);
            if (content) {
                content.classList.toggle('active');
            }
        }
    });

    const modal = document.getElementById('guideModal');
    if (modal) {
        modal.addEventListener('click', function(e) {
            if (e.target === this) {
                this.close();
            }
        });
    }

    document.addEventListener('keydown', function(e) {
        if (e.key === 'Escape') {
            const modal = document.getElementById('guideModal');
            if (modal) {
                modal.close();
            }
        }
    });

    performCalculation();

    console.log('Solar Savings Calculator initialized ☀️ - Real-time mode enabled');
})();
