// frontend/js/floorplan.js
// Handles AI floor‑plan generation UI interactions

document.addEventListener('DOMContentLoaded', () => {
  const generateBtn = document.getElementById('generateFloorplanBtn');
  const resultDiv = document.getElementById('floorplanResult');

  if (!generateBtn) return; // UI not present on this page

  generateBtn.addEventListener('click', async () => {
    // Gather input values
    const plotArea = document.getElementById('plotArea').value.trim();
    const plotWidth = document.getElementById('plotWidth').value.trim();
    const plotLength = document.getElementById('plotLength').value.trim();
    const buildingType = document.getElementById('buildingType').value;
    const floors = document.getElementById('floors').value.trim();
    const additional = document.getElementById('additionalRequirements').value.trim();

    // Simple validation
    if (!plotArea || !plotWidth || !plotLength || !buildingType || !floors) {
      Utils.showToast('Please fill in all required floor‑plan fields.', 'error');
      return;
    }

    const payload = {
      plotArea: Number(plotArea),
      plotWidth: Number(plotWidth),
      plotLength: Number(plotLength),
      buildingType,
      floors: Number(floors),
      additionalRequirements: additional
    };

    try {
      generateBtn.disabled = true;
      generateBtn.textContent = 'Generating...';
      const res = await API.post('/customer/generate-floor-plan', payload);
      if (res.success && res.imageUrl) {
        resultDiv.innerHTML = `
          <img src="${res.imageUrl}" alt="Generated Floor Plan" style="max-width:100%; height:auto;" />
          <br/>
          <a href="${res.imageUrl}" download="floorplan.png" class="btn btn-success btn-sm" style="margin-top:8px; display:inline-block;">Download</a>
        `;
      } else {
        Utils.showToast(res.error || 'Failed to generate floor plan.', 'error');
      }
    } catch (err) {
      console.error('Floorplan generation error:', err);
      Utils.showToast(err.message || 'Unexpected error.', 'error');
    } finally {
      generateBtn.disabled = false;
      generateBtn.textContent = 'Generate Floor Plan';
    }
  });
});
