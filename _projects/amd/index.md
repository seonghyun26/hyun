**AMD** lets you explore **molecular dynamics simulations** through a graphical interface in your browser. Start with a sample protein or upload your own structure, inspect it in 3D, and set up a GROMACS simulation with optional enhanced sampling through PLUMED.

You can track progress in real time, then replay the trajectory in 3D and use interactive plots to see how the molecule’s structure and energy change over time. AMD runs locally with Docker.

{% include project-image.html hero=true %}

## 1. Log In

Open `http://localhost:8000` in your browser and sign in. AMD saves each user’s sessions and settings in a local SQLite database.

![Login]({{ site.baseurl }}/projects/amd/login.png)

## 2. Create a New Session

In this walkthrough, you’ll use metadynamics to explore how chignolin changes shape. Click **+ New Session** in the dashboard sidebar. You can return to the sidebar later to switch between sessions.

![Dashboard]({{ site.baseurl }}/projects/amd/dashboard.png)

Choose **Chignolin (CLN025)** under **Molecule System** and **Metadynamics** under **Simulation Method**. For **GROMACS Template**, select **Default** to fill in the initial simulation parameters.

To try another molecule, choose Alanine Dipeptide, Trp-cage, or BBA, or select **Blank** to upload your own structure. You can also switch methods or choose a different template.

![Session Creation]({{ site.baseurl }}/projects/amd/session-creation.png)

## 3. Load and Inspect the Molecule

Open the **Molecule** tab and rotate chignolin in the 3D viewer. Try **Cartoon** to see how the backbone folds into a hairpin, then switch to **Ball+Stick** to inspect individual atoms and bonds. **Surface** shows the molecule’s outer shape.

Below the viewer, **Molecule Files** lists the original structure, processed conformations, and topology files. To add another structure, drag a file into the panel or search the RCSB Protein Data Bank directly.

![Molecule Viewer]({{ site.baseurl }}/projects/amd/session-molecule.png)

## 4. Configure GROMACS Parameters

Open the **GROMACS** tab to review the values from your template. The settings shown here give you 1 ns of simulated time at 300 K.

- **System** — The example uses the CHARMM27 force field, Vacuum as the solvent, and a cubic box with 1.2 nm of clearance. Choose a GPU or CPU under **Compute**.
- **Simulation Length** — The run spans 500,000 steps of 2 fs each. Change **Steps** to adjust the duration while keeping the same timestep.
- **Temperature** — The reference temperature is 300 K and the thermostat time constant is 0.1 ps.
- **Advanced Parameters** — Expand this section to review the Coulomb and van der Waals cutoffs, the electrostatics method (PME), the PME order, and the Fourier spacing.

**Suggest Settings** is a planned feature for recommending parameters based on your molecular system and simulation method.

![GROMACS Config]({{ site.baseurl }}/projects/amd/session-gromacs.png)

## 5. Set Up Metadynamics

Open the **Method** tab and select **MetaD**. In metadynamics, you choose a few measurements, called collective variables (CVs), to describe how the molecule changes shape. PLUMED uses these measurements to encourage the molecule to explore new conformations.

Under **Collective Variables**, click two atoms in the 3D viewer to track the distance between them, or enter their indices directly. To define several CVs at once, open **Macro** and choose all Cα distances, consecutive Cα distances, or backbone torsion angles (φ/ψ).

In **Metadynamics**, **Height** and **Sigma** control the height and width of each Gaussian hill. **Pace** sets how often PLUMED adds a hill, and **Stride** sets how often it records the CVs. For well-tempered metadynamics, enter a **Bias factor** and match **Temperature** to the GROMACS reference temperature of 300 K.

Click **Preview PLUMED** to review the generated input file. **Suggest CVs** is a planned feature for recommending collective variables based on your molecule and sampling method.

![Method Selection]({{ site.baseurl }}/projects/amd/session-method.png)

## 6. Launch the Simulation

Click **Start MD Simulation** to check the duration and step count. The screenshot below shows a shorter run of 100 ps (50,000 steps). If you kept the settings from step 4, expect 1 ns (500,000 steps).

Under **Output Logging**, check how often AMD writes each file and how much disk space the run will need. In the example, AMD saves a compressed trajectory frame (`.xtc`) every 10 steps. PLUMED records the collective variables in `COLVAR` and the Gaussian hills in `HILLS`.

Click **Edit Settings** to make changes or **Run** to start the simulation.

![Start Simulation]({{ site.baseurl }}/projects/amd/session-runMD.png)

## 7. Track Progress

Open the **Progress** tab to follow the run. **Run Summary** shows the elapsed time, estimated time remaining, and simulation speed in nanoseconds per day. The progress bar shows how many steps are complete.

Once the run finishes, replay chignolin’s motion in the **Trajectory** viewer. You can pause to inspect a conformation, reset the view, capture a screenshot, or switch to fullscreen.

![Progress Monitoring]({{ site.baseurl }}/projects/amd/session-progress.png)

## 8. Analyze Results

When the green **Simulation Finished** banner appears, click **+ Add** in the **Results** panel. Choose the plots you want, such as potential energy or a Ramachandran plot, then click **Run Analysis**.

![Add Analysis]({{ site.baseurl }}/projects/amd/session-analysis.png)

Resize and rearrange the interactive plots to compare them side by side. For example, place the root-mean-square deviation (RMSD) plot next to the energy plot to see whether changes in chignolin’s structure coincide with changes in energy.

![Analysis Results]({{ site.baseurl }}/projects/amd/session-analysis-result.png)

**AI Analysis** is a planned feature for identifying metastable states and assessing whether a simulation has converged.

---

**Tech Stack** · TypeScript · Python · Jupyter Notebook · Shell

**License** · MIT
