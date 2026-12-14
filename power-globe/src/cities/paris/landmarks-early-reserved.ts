import type { Reserved } from '../../city/config';

/**
 * Ground the landmarks before 1900 hold, [lon, lat, radius m, from, to | null]:
 * the city fabric and trees keep clear of it while the landmark stands. (The
 * walls, bridges and windmills are not reserved: the fabric's houses crowd
 * against them, as they did.)
 */
export const RESERVED_EARLY: Reserved[] = [
  [2.34985, 48.85289, 75, 1163, null], // Notre-Dame
  [2.3437, 48.8466, 60, 50, 300], // the forum of Lutetia
  [2.34375, 48.8505, 45, 200, null], // the baths and the Hôtel de Cluny
  [2.35293, 48.84508, 45, 100, 300], // the arena
  [2.35293, 48.84508, 45, 1916, null], // the arena (uncovered)
  [2.33855, 48.86037, 100, 1202, null], // the Louvre, the Cour Carrée
  [2.3355, 48.8613, 90, 1852, null], // the Louvre, Napoleon III's courts
  [2.3352, 48.8597, 45, 1595, null], // the Grande Galerie
  [2.333, 48.8604, 45, 1595, null], // the Grande Galerie
  [2.3308, 48.8612, 45, 1595, null], // the Grande Galerie
  [2.3315, 48.8608, 50, 1564, 1883.5], // the Tuileries palace
  [2.3323, 48.8619, 50, 1564, 1883.5], // the Tuileries palace
  [2.3331, 48.863, 50, 1564, 1883.5], // the Tuileries palace
  [2.3522, 48.8565, 70, 1533, null], // the Hôtel de Ville
  [2.3455, 48.8557, 110, 1000, null], // the Palais de la Cité, Sainte-Chapelle
  [2.3436, 48.8566, 40, 1607, null], // Place Dauphine
  [2.338, 48.8648, 130, 1633, null], // the Palais-Royal
  [2.3372, 48.8484, 90, 1615, null], // the Luxembourg palace
  [2.3126, 48.8558, 220, 1671, null], // the Invalides
  [2.3372, 48.8574, 60, 1662, null], // the Institut
  [2.3182, 48.8615, 90, 1722, null], // the Palais Bourbon
  [2.3037, 48.851, 150, 1751, null], // the École Militaire
  [2.36554, 48.85562, 95, 1605, null], // Place des Vosges
  [2.32944, 48.86747, 85, 1699, null], // Place Vendôme
  [2.32113, 48.86548, 150, 1755, null], // Place de la Concorde
  [2.1205, 48.8049, 260, 1631, null], // Versailles
  [2.33171, 48.87204, 90, 1862, null], // the Opéra
  [2.288, 48.8624, 130, 1878, 1935.3], // the Trocadéro palace
  [2.3448, 48.8618, 160, 1854, 1971.5], // Les Halles
  [2.34285, 48.86285, 40, 1767, null], // the Halle aux blés
  [2.35589, 48.88087, 130.0, 1865, null], // Gare du Nord
  [2.35931, 48.87697, 124.50000000000001, 1850, null], // Gare de l'Est
  [2.32419, 48.87722, 141.0, 1889, null], // Gare Saint-Lazare
  [2.36613, 48.84205, 174.0, 1867, null], // Gare d'Austerlitz
  [2.32325, 48.84357, 90, 1852, 1969], // the old Gare Montparnasse
  [2.30165, 48.85349, 140, 1889.3, 1910], // the Galerie des machines
  [2.29448, 48.85826, 90, 1887, null], // the Eiffel Tower
  [2.35976, 48.93548, 60, 1135, null], // Saint-Denis
  [2.33446, 48.85396, 45, 990, null], // Saint-Germain-des-Prés
  [2.3475, 48.8461, 45, 1100, null], // Sainte-Geneviève, the Tour Clovis
  [2.34808, 48.84653, 35, 1494, null], // Saint-Étienne-du-Mont
  [2.3408, 48.8597, 40, 1200, null], // Saint-Germain-l'Auxerrois
  [2.35473, 48.8555, 35, 1494, null], // Saint-Gervais
  [2.3452, 48.8634, 55, 1532, null], // Saint-Eustache
  [2.33489, 48.85101, 65, 1646, null], // Saint-Sulpice
  [2.34892, 48.858, 25, 1509, null], // the Tour Saint-Jacques
  [2.34336, 48.84887, 55, 1635, null], // the Sorbonne
  [2.34189, 48.8406, 80, 1645, null], // the Val-de-Grâce
  [2.34608, 48.8462, 65, 1758, null], // the Panthéon
  [2.32447, 48.87003, 55, 1764, null], // the Madeleine
  [2.3189, 48.87621, 50, 1860, null], // Saint-Augustin
  [2.34302, 48.8868, 70, 1875, null], // Sacré-Cœur
  [2.29504, 48.87378, 40, 1806, null], // the Arc de Triomphe
  [2.33291, 48.86173, 18, 1806, null], // the Arc du Carrousel
  [2.3681, 48.85305, 60, 1370, 1789.6], // the Bastille
  [2.36914, 48.85317, 18, 1831, null], // the July Column
  [2.34728, 48.85775, 35, 1130, 1808], // the Grand Châtelet
  [2.36155, 48.86495, 55, 1240, 1808], // the Temple
  [2.4357, 48.8426, 200, 1361, null], // Vincennes
];
