const { Demande, Formation } = require('../models');

async function lister(agentId, criteres) {
  const filtre = { agentId: agentId, dateDecision: { $ne: null } };

  if (criteres.decision === 'ACCEPTEE' || criteres.decision === 'REFUSEE') {
    filtre.statut = criteres.decision;
  }

  if (criteres.type === 'FORMATEUR') {
    filtre.type = 'FORMATEUR';
  }
  if (criteres.type === 'NOUVELLE_FORMATION' || criteres.type === 'MODIFICATION') {
    filtre.type = 'VALIDATION';
    filtre.typeValidation = criteres.type;
  }

  let ordre = -1;
  if (criteres.tri === 'asc') {
    ordre = 1;
  }

  const demandes = await Demande.find(filtre).sort({ dateDecision: ordre }).lean();

  const ids = [];
  for (let i = 0; i < demandes.length; i++) {
    if (demandes[i].formationId) {
      ids.push(demandes[i].formationId);
    }
  }

  const formations = await Formation.find({ _id: { $in: ids } }).select('titre').lean();
  const titres = {};
  for (let i = 0; i < formations.length; i++) {
    titres[String(formations[i]._id)] = formations[i].titre;
  }

  const lignes = [];
  for (let i = 0; i < demandes.length; i++) {
    const d = demandes[i];
    let typeLibelle = '';
    let element = '';

    if (d.type === 'FORMATEUR') {
      typeLibelle = 'Demande de formateur';
      if (d.demandeur) {
        element = (d.demandeur.prenom || '') + ' ' + (d.demandeur.nom || '');
      }
    } else {
      if (d.typeValidation === 'MODIFICATION') {
        typeLibelle = 'Modification de formation';
      } else {
        typeLibelle = 'Validation de formation';
      }
      element = titres[String(d.formationId)] || '(formation introuvable)';
    }

    lignes.push({
      date: d.dateDecision,
      typeLibelle: typeLibelle,
      element: element,
      statut: d.statut,
      commentaire: d.commentaire || ''
    });
  }

  return lignes;
}

module.exports = { lister };