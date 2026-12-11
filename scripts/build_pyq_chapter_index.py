"""Maps all 18,519 real PYQ questions across 187 papers into the 125 syllabus chapters.

Builds two outputs:
  - data/pyq-chapter-index.json: compact lookup { chapters: { [fileId]: { [paperId]: [qid, ...] } } }
  - lib/pyq-chapter-catalog.ts: typed metadata array for UI rendering without disk I/O
"""

from __future__ import annotations
import glob
import json
import math
import os
import re
import xml.etree.ElementTree as ET
from collections import Counter, defaultdict

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
os.chdir(ROOT)

STOPWORDS = {
    "the", "and", "for", "with", "that", "this", "from", "which", "what", "when", "where",
    "into", "are", "was", "were", "will", "have", "has", "had", "not", "but", "all",
    "one", "two", "three", "four", "find", "value", "given", "then", "following", "statement",
    "statements", "correct", "incorrect", "true", "false", "consider", "respectively", "equal",
    "ratio", "between", "about", "ratio", "let", "suppose", "such", "than", "only", "both",
    "neither", "none", "above", "below", "choose", "option", "question", "calculate", "determine",
    "identify", "select", "answer", "mark", "marks", "num", "den", "fig", "shown", "figure",
}

# Curated high-signal anchor phrases per syllabus chapter fileId (all 125 chapters)
ANCHORS: dict[str, list[str]] = {
    # Physics Class 11
    "physical_world": ["fundamental force", "strong nuclear", "weak nuclear", "unification", "reductionism"],
    "units_and_measurements": ["dimensional formula", "dimensions of", "significant figures", "vernier", "screw gauge", "percentage error", "least count", "parallax", "mlt"],
    "kinematics": ["projectile", "uniform acceleration", "velocity-time", "displacement", "relative velocity", "free fall", "trajectory", "range of", "maximum height", "horizontal range", "motion in a straight"],
    "laws_of_motion": ["coefficient of friction", "static friction", "kinetic friction", "newton's", "pulley", "tension", "banking of road", "centripetal force", "inclined plane", "pseudo force", "free body"],
    "work_energy_power": ["work-energy", "conservative force", "elastic collision", "inelastic collision", "restitution", "kinetic energy", "potential energy", "power", "spring potential"],
    "system_of_particles": ["moment of inertia", "angular momentum", "torque", "centre of mass", "center of mass", "rolling without slipping", "radius of gyration", "parallel axis", "perpendicular axis", "rotational"],
    "gravitation": ["kepler", "escape velocity", "orbital velocity", "geostationary", "gravitational potential", "acceleration due to gravity", "gravitational field", "depth d", "altitude h"],
    "mechanical_properties_of_solids": ["young's modulus", "youngs modulus", "bulk modulus", "shear modulus", "poisson", "hooke's law", "elasticity", "tensile stress", "strain", "elastic energy"],
    "mechanical_properties_of_fluids": ["bernoulli", "stokes law", "terminal velocity", "viscosity", "surface tension", "capillary", "excess pressure", "soap bubble", "reynolds", "torricelli", "pascal", "archimedes", "buoyant"],
    "thermal_properties_of_matter": ["specific heat", "latent heat", "calorimetry", "thermal conductivity", "newton's law of cooling", "wien's displacement", "stefan-boltzmann", "emissivity", "thermal expansion", "bimetallic"],
    "thermodynamics": ["carnot", "isothermal", "adiabatic", "isobaric", "isochoric", "first law of thermodynamics", "efficiency of heat engine", "refrigerator", "gamma", "cyclic process", "pv diagram"],
    "kinetic_theory": ["rms speed", "root mean square", "mean free path", "degrees of freedom", "equipartition", "ideal gas", "monoatomic", "diatomic", "maxwell speed", "boltzmann constant"],
    "oscillations": ["simple harmonic", "shm", "time period", "simple pendulum", "spring-mass", "spring constant", "damped oscillation", "amplitude", "phase difference", "mean position"],
    "waves": ["doppler", "standing wave", "stationary wave", "organ pipe", "stretched string", "beats", "fundamental frequency", "overtone", "harmonic", "ultrasonic", "wavelength", "speed of sound"],
    # Physics Class 12
    "electric_charges_and_fields": ["coulomb", "gauss's law", "gauss law", "electric flux", "electric dipole", "electric field lines", "linear charge density", "surface charge density", "point charge"],
    "electrostatic_potential_and_capacitance": ["capacitor", "capacitance", "dielectric", "equipotential", "electrostatic potential", "parallel plate", "energy stored in capacitor", "van de graaff", "spherical capacitor"],
    "current_electricity": ["wheatstone", "kirchhoff", "potentiometer", "meter bridge", "galvanometer", "drift velocity", "resistivity", "ohm's law", "internal resistance", "emf", "cell", "ammeter", "voltmeter"],
    "moving_charges_and_magnetism": ["biot-savart", "ampere's circuital", "solenoid", "toroid", "lorentz", "cyclotron", "moving coil galvanometer", "force between two parallel", "magnetic field at center", "helical"],
    "magnetism_and_matter": ["diamagnetic", "paramagnetic", "ferromagnetic", "curie", "hysteresis", "retentivity", "coercivity", "susceptibility", "magnetic dipole", "dip angle", "declination", "bar magnet"],
    "electromagnetic_induction": ["faraday", "lenz", "motional emf", "self inductance", "mutual inductance", "eddy current", "magnetic flux", "inductor", "lenz's law"],
    "alternating_current": ["lcr", "impedance", "reactance", "power factor", "resonant frequency", "transformer", "rms value", "wattless current", "quality factor", "ac circuit", "phase angle"],
    "electromagnetic_waves": ["displacement current", "poynting", "electromagnetic wave", "radio waves", "microwaves", "ultraviolet", "x-rays", "gamma rays", "c = 1/sqrt", "e0/b0"],
    "ray_optics_and_optical_instruments": ["snell's law", "refractive index", "total internal reflection", "critical angle", "concave mirror", "convex lens", "prism", "angle of deviation", "microscope", "telescope", "power of lens", "lens maker"],
    "wave_optics": ["young's double slit", "ydse", "interference", "diffraction", "polarization", "polarisation", "brewster", "malus", "fringe width", "huygens", "coherent sources", "central maxima"],
    "dual_nature_of_radiation": ["photoelectric", "work function", "stopping potential", "de broglie", "de-broglie", "threshold frequency", "einstein equation", "photon", "davisson"],
    "atoms": ["bohr", "rydberg", "hydrogen spectrum", "lyman", "balmer", "paschen", "ionization energy", "ground state", "excited state", "rutherford", "spectral lines"],
    "nuclei": ["half-life", "half life", "binding energy", "mass defect", "alpha decay", "beta decay", "gamma decay", "fission", "fusion", "activity", "becquerel", "nuclear radius", "q-value"],
    "semiconductor_electronics": ["p-n junction", "diode", "zener", "rectifier", "photodiode", "led", "solar cell", "logic gate", "and gate", "or gate", "nand", "nor", "xor", "transistor", "boolean", "depletion layer"],
    # Chemistry Class 11
    "some_basic_concepts_of_chemistry": ["mole", "molarity", "molality", "empirical formula", "limiting reagent", "stoichiometry", "avogadro", "equivalent weight", "normality", "ppm"],
    "structure_of_atom": ["quantum number", "orbital", "aufbau", "pauli", "hund's", "heisenberg", "uncertainty principle", "schrodinger", "node", "radial nodes", "electronic configuration", "azimuthal"],
    "classification_of_elements": ["ionization enthalpy", "electron gain enthalpy", "electronegativity", "atomic radius", "ionic radius", "isoelectronic", "periodic table", "diagonal relationship", "amphoteric"],
    "chemical_bonding": ["hybridisation", "hybridization", "vsepr", "molecular orbital", "bond order", "dipole moment", "fajan", "hydrogen bond", "lattice energy", "sigma bond", "pi bond"],
    "states_of_matter": ["van der waals", "compressibility factor", "boyle's", "charles", "dalton's law", "graham's law", "critical temperature", "liquefaction", "ideal gas", "real gas"],
    "chemical_thermodynamics": ["enthalpy", "gibbs free energy", "entropy", "hess's law", "bond dissociation", "combustion", "spontaneity", "deltag", "deltah", "deltas"],
    "equilibrium": ["equilibrium constant", "le chatelier", "solubility product", "ksp", "ph of", "buffer", "pka", "pkb", "common ion", "ostwald", "conjugate acid", "bronsted", "lewis acid"],
    "redox_reactions": ["oxidation number", "oxidation state", "disproportionation", "oxidising agent", "reducing agent", "redox", "balancing", "stock notation"],
    "hydrogen": ["heavy water", "d2o", "hydrogen peroxide", "h2o2", "syngas", "hydride", "hardness of water", "calgon", "volume strength"],
    "s_block_elements": ["alkali metal", "alkaline earth", "solvay", "plaster of paris", "gypsum", "quick lime", "bleaching powder", "baking soda", "washing soda", "lithium", "beryllium", "flame colour"],
    "p_block_elements_11": ["borax", "boric acid", "diborane", "allotropes of carbon", "fullerene", "silicate", "silicone", "zeolite", "borazine", "inert pair", "group 13", "group 14"],
    "some_basic_principles_of_organic_chemistry": ["iupac", "inductive effect", "hyperconjugation", "resonance", "electromeric", "carbocation", "carbanion", "free radical", "kjeldahl", "carius", "lassaigne", "isomer", "stereoisomer", "enantiomer"],
    "hydrocarbons": ["alkane", "alkene", "alkyne", "wurtz", "markovnikov", "peroxide effect", "ozonolysis", "benzene", "friedel-crafts", "aromaticity", "huckel", "kolbe", "lindlar"],
    "environmental_chemistry": ["photochemical smog", "greenhouse", "ozone depletion", "acid rain", "bod", "cod", "eutrophication", "tropospheric", "stratospheric", "cfc"],
    # Chemistry Class 12
    "the_solid_state": ["bragg", "fcc", "bcc", "packing efficiency", "unit cell", "schottky", "frenkel", "void", "octahedral void", "tetrahedral void", "coordination number", "crystal lattice"],
    "solutions": ["raoult", "azeotrope", "colligative", "boiling point elevation", "freezing point depression", "osmotic pressure", "van 't hoff", "henry's law", "vapour pressure", "isotonic"],
    "electrochemistry": ["nernst", "standard electrode potential", "kohlrausch", "conductance", "molar conductivity", "faraday", "fuel cell", "daniel cell", "galvanic", "electrolytic", "corrosion"],
    "chemical_kinetics": ["rate law", "order of reaction", "rate constant", "arrhenius", "activation energy", "first order", "zero order", "half-life", "collision theory", "molecularity"],
    "surface_chemistry": ["freundlich", "adsorption", "physisorption", "chemisorption", "colloid", "sol", "tyndall", "brownian", "coagulation", "hardy-schulze", "emulsion", "gold number", "catalyst"],
    "isolation_of_elements": ["ellgham", "ellingham", "froth floatation", "zone refining", "mond", "van arkel", "roasting", "calcination", "blast furnace", "bauxite", "hematite", "haematite", "smelting"],
    "p_block_elements_12": ["haber", "contact process", "ostwald process", "oxoacids", "interhalogen", "xenon", "xef4", "xef6", "noble gas", "group 15", "group 16", "group 17", "group 18", "white phosphorus"],
    "d_and_f_block_elements": ["lanthanoid contraction", "actinoid", "transition metal", "kmno4", "permanganate", "dichromate", "k2cr2o7", "spin-only magnetic moment", "coloured ion", "interstitial"],
    "coordination_compounds": ["crystal field", "cfse", "ligand", "spectrochemical", "chelate", "werner", "ambidentate", "high spin", "low spin", "optical isomerism", "linkage isomerism", "synergic bonding"],
    "haloalkanes_and_haloarenes": ["sn1", "sn2", "finkelstein", "swarts", "sandmeyer", "wurtz-fittig", "grignard", "haloarene", "ddt", "chloroform", "vicinal", "geminal", "chirality"],
    "alcohols_phenols_and_ethers": ["lucas", "reimer-tiemann", "kolbe's reaction", "williamson", "esterification", "victor meyer", "hydroboration", "cumene", "ether", "phenol", "methanol", "ethanol"],
    "aldehydes_ketones_and_carboxylic_acids": ["aldol", "cannizzaro", "clemmensen", "wolff-kishner", "tollen", "fehling", "iodoform", "hvz", "hell-volhard", "rosenmund", "stephen", "etard", "carboxylic acid", "ketone", "aldehyde"],
    "amines": ["hoffmann bromamide", "hofmann", "gabriel phthalimide", "carbylamine", "diazonium", "coupling reaction", "hinsberg", "aniline", "basic strength of amines", "amide"],
    "biomolecules_chemistry": ["glucose", "fructose", "sucrose", "maltose", "lactose", "starch", "cellulose", "zwitterion", "peptide", "denaturation", "nucleotide", "nucleoside", "vitamin", "glycosidic"],
    "polymers": ["nylon", "bakelite", "neoprene", "buna-s", "buna-n", "teflon", "dacron", "terylene", "polythene", "monomer", "copolymer", "biodegradable", "phbv", "vulcanisation"],
    "chemistry_everyday_life": ["analgesic", "antibiotic", "antiseptic", "disinfectant", "antacid", "antihistamine", "tranquilizer", "artificial sweetener", "aspartame", "saccharin", "soap", "detergent"],
    # Mathematics Class 11
    "sets": ["subset", "power set", "venn diagram", "union", "intersection", "cartesian product", "n(a u b)", "disjoint"],
    "relations_and_functions": ["domain", "range", "codomain", "modulus function", "greatest integer", "signum", "composition", "symmetric relation"],
    "trigonometric_functions": ["sin(", "cos(", "tan(", "cot(", "cosec(", "general solution", "trigonometric equation", "sin²", "cos²", "cos 2", "sin 2", "compound angle", "radian"],
    "principle_of_mathematical_induction": ["mathematical induction", "divisible by", "p(n)", "base step", "inductive step"],
    "complex_numbers_and_quadratic_equations": ["argand", "modulus of z", "argument", "omega", "cube root of unity", "quadratic equation", "discriminant", "conjugate", "de moivre", "real root", "imaginary"],
    "linear_inequalities": ["inequality", "inequation", "solution set on number line", "modulus inequality", "x >", "x <"],
    "permutations_and_combinations": ["permutation", "combination", "ncr", "npr", "binomial", "ways", "arrangements", "digits", "committee", "circular permutation", "derangement"],
    "binomial_theorem": ["binomial", "expansion", "coefficient of x", "middle term", "independent of x", "general term", "multinomial"],
    "sequences_and_series": ["arithmetic progression", "geometric progression", "harmonic progression", "am", "gm", "hm", "common difference", "common ratio", "sum to infinity", "agp", "nth term"],
    "straight_lines": ["slope", "intercept", "perpendicular distance", "concurrent", "orthocentre", "circumcentre", "centroid", "angle bisector", "image of point", "locus", "collinear", "pair of lines"],
    "conic_sections": ["circle", "parabola", "ellipse", "hyperbola", "focus", "directrix", "eccentricity", "latus rectum", "chord of contact", "tangent to the parabola", "normal to the ellipse", "asymptote"],
    "introduction_to_3d_geometry": ["octant", "centroid of tetrahedron", "distance formula in space", "section formula in 3d", "y-z plane", "x-z plane"],
    "limits_and_derivatives": ["lim ", "limit", "l'hopital", "derivative", "differentiate", "first principle", "lim x"],
    "mathematical_reasoning": ["tautology", "contradiction", "contrapositive", "converse", "negation", "truth table", "biconditional", "boolean"],
    "statistics": ["mean", "median", "mode", "variance", "standard deviation", "mean deviation", "coefficient of variation"],
    "probability": ["die", "dice", "coin", "pack of 52", "mutually exclusive", "independent events", "sample space", "random experiment"],
    # Mathematics Class 12
    "relations_and_functions_12": ["equivalence relation", "reflexive", "symmetric", "transitive", "one-one", "injective", "onto", "surjective", "bijective", "invertible", "binary operation"],
    "inverse_trigonometric_functions": ["sin⁻¹", "cos⁻¹", "tan⁻¹", "arcsin", "arctan", "arccos", "principal value", "inverse trigonometric"],
    "matrices": ["symmetric matrix", "skew-symmetric", "orthogonal matrix", "adjoint", "trace of", "singular matrix", "identity matrix", "invertible matrix", "transpose", "characteristic equation"],
    "determinants": ["determinant", "det(", "cramer", "cofactor", "minor", "system of linear equations", "trivial solution", "infinitely many solutions", "unique solution"],
    "continuity_and_differentiability": ["continuous", "differentiable", "differentiability", "rolle", "lagrange mean value", "lmvt", "chain rule", "implicit differentiation", "logarithmic differentiation"],
    "application_of_derivatives": ["increasing", "decreasing", "local maximum", "local minimum", "maxima", "minima", "tangent", "normal", "rate of change", "approximation", "inflection"],
    "integrals": ["integral", "integration", "definite integral", "indefinite integral", "integration by parts", "king's property", "antiderivative", "∫"],
    "application_of_integrals": ["area bounded", "area enclosed", "area of the region", "area under the curve", "area between"],
    "differential_equations": ["differential equation", "dy/dx", "order and degree", "integrating factor", "homogeneous differential", "variable separable", "particular solution", "orthogonal trajectory"],
    "vector_algebra": ["dot product", "cross product", "scalar triple product", "unit vector", "coplanar vectors", "projection of vector", "parallelogram", "direction cosines"],
    "three_dimensional_geometry_12": ["shortest distance", "skew lines", "equation of plane", "equation of line", "direction ratios", "direction cosines", "foot of perpendicular", "angle between planes"],
    "linear_programming": ["feasible region", "corner point", "objective function", "maximize z", "minimize z", "linear programming", "unbounded"],
    "probability_12": ["bayes", "conditional probability", "bernoulli", "binomial distribution", "poisson distribution", "probability distribution", "random variable", "variance of random"],
    # Biology Class 11
    "the_living_world": ["binomial nomenclature", "taxonomic", "herbarium", "icbn", "iczn", "genus", "species", "linnaeus", "taxonomy", "systematics"],
    "biological_classification": ["monera", "protista", "fungi", "virus", "viroid", "prion", "lichen", "mycoplasma", "archaebacteria", "cyanobacteria", "diatoms", "dinoflagellates", "basidiomycetes", "ascomycetes", "whittaker"],
    "plant_kingdom": ["algae", "chlorophyceae", "phaeophyceae", "rhodophyceae", "bryophyte", "pteridophyte", "gymnosperm", "angiosperm", "marchantia", "funaria", "selaginella", "equisetum", "pinus", "cycas", "haplo-diplontic"],
    "animal_kingdom": ["porifera", "coelenterata", "cnidaria", "ctenophora", "platyhelminthes", "aschelminthes", "annelida", "arthropoda", "mollusca", "echinodermata", "hemichordata", "chordata", "coelom", "notochord", "radula", "cnidoblast", "malpighian"],
    "morphology_of_flowering_plants": ["aestivation", "placentation", "phyllotaxy", "venation", "hypogynous", "epigynous", "perigynous", "floral formula", "fabaceae", "solanaceae", "liliaceae", "rhizome", "tap root", "adventitious", "pneumatophore"],
    "anatomy_of_flowering_plants": ["meristem", "parenchyma", "collenchyma", "sclerenchyma", "xylem", "phloem", "vascular bundle", "bulliform", "casparian strip", "pericycle", "phellogen", "cambium", "lenticel", "heartwood", "sapwood"],
    "structural_organisation_in_animals": ["epithelial", "squamous", "cuboidal", "ciliated", "connective tissue", "areolar", "adipose", "cartilage", "cockroach", "periplaneta", "earthworm", "frog", "intercalated disc", "tight junction"],
    "cell_the_unit_of_life": ["prokaryotic", "eukaryotic", "golgi", "endoplasmic reticulum", "lysosome", "mitochondria", "chloroplast", "ribosome", "plasmid", "mesosome", "fluid mosaic", "singer and nicolson", "centriole", "thylakoid"],
    "biomolecules": ["amino acid", "zwitterion", "enzyme", "km", "competitive inhibition", "chitin", "cellulose", "glycogen", "phospholipid", "lecithin", "apoenzyme", "cofactor", "prosthetic group", "nucleic acid", "secondary structure"],
    "cell_cycle_and_cell_division": ["mitosis", "meiosis", "prophase", "metaphase", "anaphase", "telophase", "leptotene", "zygotene", "pachytene", "diplotene", "diakinesis", "crossing over", "chiasmata", "synaptonemal", "g1 phase", "s phase", "quiescent"],
    "transport_in_plants": ["water potential", "osmosis", "plasmolysis", "imbibition", "apoplast", "symplast", "root pressure", "guttation", "transpiration", "stoma", "guard cell", "phloem loading", "girdling"],
    "mineral_nutrition": ["macronutrient", "micronutrient", "nitrogen fixation", "rhizobium", "leghaemoglobin", "nitrogenase", "nitrosomonas", "nitrobacter", "chlorosis", "necrosis", "hydroponics"],
    "photosynthesis_in_higher_plants": ["photosystem", "ps i", "ps ii", "calvin cycle", "c3", "c4", "hatch and slack", "kranz anatomy", "rubisco", "photorespiration", "chemiosmotic", "blackman", "cyclic photophosphorylation"],
    "respiration_in_plants": ["glycolysis", "embden", "krebs", "tca cycle", "fermentation", "respiratory quotient", "r.q.", "electron transport", "cytochrome", "oxidative phosphorylation", "f0-f1", "pyruvate"],
    "plant_growth_and_development": ["auxin", "gibberellin", "cytokinin", "ethylene", "abscisic acid", "aba", "photoperiodism", "vernalisation", "vernalization", "apical dominance", "bolting", "ethephon", "iaa"],
    "digestion_and_absorption": ["salivary", "pepsin", "trypsin", "bile", "chylomicron", "peristalsis", "succus entericus", "villi", "crypts of lieberkuhn", "kwashiorkor", "marasmus", "brunner", "rennin"],
    "breathing_and_exchange_of_gases": ["tidal volume", "vital capacity", "residual volume", "spirometer", "oxyhaemoglobin", "bohr effect", "haldane", "carbonic anhydrase", "emphysema", "asthma", "pneumotaxic", "alveoli"],
    "body_fluids_and_circulation": ["neutrophil", "eosinophil", "basophil", "erythroblastosis", "sino-atrial", "sa node", "purkinje", "cardiac cycle", "electrocardiogram", "ecg", "qrs complex", "systole", "diastole", "double circulation", "angina"],
    "excretory_products_and_their_elimination": ["nephron", "glomerular", "bowman's capsule", "loop of henle", "jga", "renin-angiotensin", "aldosterone", "adh", "vasopressin", "counter current", "ureotelism", "uricotelism", "dialysis"],
    "locomotion_and_movement": ["sarcomere", "actin", "myosin", "troponin", "tropomyosin", "z-line", "a-band", "h-zone", "synovial", "pivot joint", "hinge joint", "osteoporosis", "myasthenia gravis", "tetany", "gout"],
    "neural_control_and_coordination": ["neuron", "axon", "myelin", "node of ranvier", "synapse", "neurotransmitter", "depolarisation", "repolarisation", "resting potential", "cerebellum", "hypothalamus", "medulla", "retina", "rods and cones", "cochlea", "organ of corti"],
    "chemical_coordination_and_integration": ["pituitary", "thyroid", "parathyroid", "adrenal", "islets of langerhans", "insulin", "glucagon", "oxytocin", "melatonin", "thymosin", "acromegaly", "cretinism", "graves", "addison", "second messenger"],
    # Biology Class 12
    "reproduction_in_organisms": ["binary fission", "budding", "zoospore", "conidia", "gemmule", "vegetative propagation", "water hyacinth", "oestrous", "menstrual cycle", "parthenogenesis", "syngamy"],
    "sexual_reproduction_in_flowering_plants": ["microsporangium", "tapetum", "sporopollenin", "megasporangium", "embryo sac", "filiform apparatus", "autogamy", "geitonogamy", "xenogamy", "double fertilisation", "triple fusion", "endosperm", "apomixis", "polyembryony", "scutellum"],
    "human_reproduction": ["spermatogenesis", "oogenesis", "sertoli", "leydig", "acrosome", "graafian follicle", "corpus luteum", "menstruation", "ovulation", "implantation", "blastocyst", "placenta", "colostrum", "parturition", "lh surge"],
    "reproductive_health": ["amniocentesis", "iud", "copper-t", "saheli", "vasectomy", "tubectomy", "mtp", "ivf", "gift", "zift", "icsi", "gamete", "std", "fertility"],
    "principles_of_inheritance": ["mendel", "monohybrid", "dihybrid", "test cross", "incomplete dominance", "codominance", "pleiotropy", "polygenic", "linkage", "morgan", "drosophila", "sex determination", "haemophilia", "sickle cell", "phenylketonuria", "turner", "klinefelter", "down syndrome", "pedigree"],
    "molecular_basis_of_inheritance": ["dna", "rna", "nucleosome", "histone", "chargaff", "hershey and chase", "meselson and stahl", "replication", "okazaki", "transcription", "splicing", "intron", "exon", "lac operon", "genetic code", "codon", "translation", "trna", "dna fingerprinting", "vntr", "human genome"],
    "evolution": ["hardy-weinberg", "natural selection", "homologous", "analogous", "divergent evolution", "convergent evolution", "industrial melanism", "adaptive radiation", "miller", "oparin", "australopithecus", "homo erectus", "neanderthal"],
    "human_health_and_disease": ["plasmodium", "malaria", "typhoid", "widal", "pneumonia", "filariasis", "wuchereria", "igg", "ige", "iga", "igm", "active immunity", "passive immunity", "hiv", "aids", "oncogene", "interferon", "opioids", "cannabinoid"],
    "strategies_for_food_production": ["inbreeding", "outbreeding", "moet", "apiculture", "biofortification", "atlas 66", "somaclonal", "single cell protein", "spirulina", "totipotency", "pomato", "himgiri"],
    "microbes_in_human_welfare": ["lactobacillus", "saccharomyces", "penicillium", "statins", "monascus", "cyclosporin", "trichoderma", "streptokinase", "biogas", "methanogen", "baculovirus", "mycorrhiza", "bod", "sewage treatment"],
    "biotechnology_principles": ["restriction", "ecor", "pbr322", "plasmid", "gel electrophoresis", "ethidium bromide", "pcr", "taq polymerase", "bioreactor", "palindromic", "sticky ends", "microinjection", "biolistics", "gene gun", "downstream"],
    "biotechnology_applications": ["bt cotton", "cry1ac", "bacillus thuringiensis", "rna interference", "rnai", "meloidogyne", "humulin", "ada deficiency", "gene therapy", "elisa", "transgenic", "biopiracy", "geac"],
    "organisms_and_populations": ["carrying capacity", "verhulst-pearl", "logistic growth", "exponential growth", "mutualism", "commensalism", "parasitism", "amensalism", "predation", "gause", "conformers", "diapause", "allen's rule", "macarthur"],
    "ecosystem": ["gross primary productivity", "gpp", "npp", "decomposition", "humification", "leaching", "pyramid of", "standing crop", "standing state", "ecological succession", "pioneer species", "hydrarch", "xerarch", "10 per cent"],
    "biodiversity_and_conservation": ["alpha diversity", "species-area", "alexander von humboldt", "rivet popper", "evil quartet", "in situ", "ex situ", "hotspot", "red data book", "iucn", "cryopreservation", "ramsar", "biodiversity"],
    "environmental_issues_12": ["electrostatic precipitator", "catalytic converter", "cng", "biomagnification", "eutrophication", "dallas", "el nino", "montreal protocol", "kyoto", "jhum", "chipko", "amrita devi", "dobson"],
}


def tokenize(s: str) -> list[str]:
    s_low = s.lower()
    words = re.findall(r"[a-z]{3,}", s_low)
    return [w for w in words if w not in STOPWORDS]


def parse_syllabus() -> list[dict]:
    src = open("lib/syllabus.ts", encoding="utf-8").read()
    chapters = []
    cur_cls = ""
    cur_sub = ""
    for line in src.splitlines():
        if "Class11:" in line:
            cur_cls = "Class11"
        elif "Class12:" in line:
            cur_cls = "Class12"
        elif re.match(r"\s*(Physics|Chemistry|Mathematics|Biology)\s*:\s*\[", line):
            cur_sub = re.match(r"\s*(Physics|Chemistry|Mathematics|Biology)", line).group(1)
        m = re.search(r'name:\s*"([^"]+)",\s*file:\s*"([^"]+\.xml)"', line)
        if m and cur_cls and cur_sub:
            chapters.append({
                "cls": cur_cls,
                "subject": cur_sub,
                "name": m.group(1),
                "fileId": m.group(2).replace(".xml", ""),
            })
    return chapters


def normalize_subject(raw_sub: str) -> str:
    s = (raw_sub or "").strip()
    if s in ("Botany", "Zoology", "Biology"):
        return "Biology"
    if s in ("Physics", "Chemistry", "Mathematics"):
        return s
    return "Physics"


def main():
    chapters = parse_syllabus()
    print(f"Parsed {len(chapters)} syllabus chapters.")

    # Build per-subject chapter TF-IDF vocabulary from existing 125 chapter XMLs
    chap_by_sub: dict[str, list[dict]] = defaultdict(list)
    tf_by_chap: dict[str, Counter] = {}
    df_by_sub: dict[str, Counter] = defaultdict(Counter)

    for ch in chapters:
        fid = ch["fileId"]
        sub = ch["subject"]
        chap_by_sub[sub].append(ch)
        xml_path = os.path.join("raw_questions", f"{fid}.xml")
        c = Counter()
        # Include chapter name words + anchors
        for w in tokenize(ch["name"]):
            c[w] += 4
        if os.path.exists(xml_path):
            root = ET.parse(xml_path).getroot()
            for q in root.findall(".//question"):
                txt = (q.findtext("text") or "") + " " + (q.findtext("explanation") or "")
                for w in tokenize(txt):
                    c[w] += 1
        tf_by_chap[fid] = c
        for w in c:
            df_by_sub[sub][w] += 1

    # Precompute IDF + normalized weights per chapter
    weights_by_chap: dict[str, dict[str, float]] = {}
    for ch in chapters:
        fid = ch["fileId"]
        sub = ch["subject"]
        n_ch = max(1, len(chap_by_sub[sub]))
        c = tf_by_chap[fid]
        tot = max(1, sum(c.values()))
        wmap = {}
        norm_sq = 0.0
        for tok, cnt in c.items():
            tf = cnt / tot
            idf = math.log((n_ch + 1) / (df_by_sub[sub][tok] + 0.5)) + 1.0
            val = tf * idf
            wmap[tok] = val
            norm_sq += val * val
        norm = math.sqrt(norm_sq) or 1.0
        weights_by_chap[fid] = {k: v / norm for k, v in wmap.items()}

    # Classify all 187 PYQ XMLs
    pyq_files = sorted(glob.glob("raw_questions/jee_main_*.xml") + glob.glob("raw_questions/neet_*.xml"))
    by_chapter: dict[str, dict[str, list[str]]] = defaultdict(lambda: defaultdict(list))
    stats = {
        ch["fileId"]: {"jee": 0, "neet": 0, "total": 0, "figs": 0}
        for ch in chapters
    }

    for fp in pyq_files:
        paper_id = os.path.basename(fp)[:-4]
        is_jee = paper_id.startswith("jee_")
        root = ET.parse(fp).getroot()
        for q in root.findall(".//question"):
            qid = q.attrib.get("id", "")
            sub = normalize_subject(q.findtext("subject") or "")
            raw_text = ((q.findtext("text") or "") + " " + " ".join((o.text or "") for o in q.findall("option")) + " " + (q.findtext("explanation") or "")[:400]).lower()
            has_img = bool((q.findtext("image") or "").strip())

            toks = Counter(tokenize(raw_text))
            candidates = chap_by_sub[sub]
            best_fid = candidates[0]["fileId"]
            best_score = -1.0

            for ch in candidates:
                fid = ch["fileId"]
                score = 0.0
                # Anchor phrase bonus
                for phrase in ANCHORS.get(fid, ()):
                    if phrase in raw_text:
                        score += 0.35 + (0.15 if " " in phrase else 0.0)
                # TF-IDF cosine similarity
                wmap = weights_by_chap[fid]
                dot = sum(wmap[t] * cnt for t, cnt in toks.items() if t in wmap)
                if toks:
                    score += dot / math.sqrt(sum(v * v for v in toks.values()))
                if score > best_score:
                    best_score = score
                    best_fid = fid

            by_chapter[best_fid][paper_id].append(qid)
            st = stats[best_fid]
            st["total"] += 1
            if is_jee:
                st["jee"] += 1
            else:
                st["neet"] += 1
            if has_img:
                st["figs"] += 1

    os.makedirs("data", exist_ok=True)
    idx_out = {"chapters": {fid: dict(pmap) for fid, pmap in by_chapter.items()}}
    with open("data/pyq-chapter-index.json", "w", encoding="utf-8") as f:
        json.dump(idx_out, f, separators=(",", ":"))

    catalog_rows = []
    for ch in chapters:
        st = stats[ch["fileId"]]
        if st["total"] > 0:
            catalog_rows.append({
                "fileId": ch["fileId"],
                "name": ch["name"],
                "subject": ch["subject"],
                "cls": ch["cls"],
                "total": st["total"],
                "jee": st["jee"],
                "neet": st["neet"],
                "figs": st["figs"],
            })

    ts_src = (
        "// Auto-generated by scripts/build_pyq_chapter_index.py — do not edit by hand.\n\n"
        "export interface PyqChapterMeta {\n"
        "  fileId: string;\n"
        "  name: string;\n"
        '  subject: "Physics" | "Chemistry" | "Mathematics" | "Biology";\n'
        '  cls: "Class11" | "Class12";\n'
        "  total: number;\n"
        "  jee: number;\n"
        "  neet: number;\n"
        "  figs: number;\n"
        "}\n\n"
        f"export const PYQ_CHAPTER_CATALOG: PyqChapterMeta[] = {json.dumps(catalog_rows, indent=2)};\n"
    )
    with open("lib/pyq-chapter-catalog.ts", "w", encoding="utf-8") as f:
        f.write(ts_src)

    sz = os.path.getsize("data/pyq-chapter-index.json") / 1024.0
    print(f"Mapped total={sum(r['total'] for r in catalog_rows)} PYQs across {len(catalog_rows)} chapters.")
    print(f"Wrote data/pyq-chapter-index.json ({sz:.1f} KB) and lib/pyq-chapter-catalog.ts.")
    for s in ("Physics", "Chemistry", "Mathematics", "Biology"):
        top3 = sorted([r for r in catalog_rows if r["subject"] == s], key=lambda x: -x["total"])[:3]
        print(f"  {s}: chapters={sum(1 for r in catalog_rows if r['subject']==s)}, top={[ (x['fileId'], x['total']) for x in top3 ]}")


if __name__ == "__main__":
    main()
