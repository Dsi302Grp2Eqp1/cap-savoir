const mongoose = require('mongoose');
const models = require('../models');
const ErreurApi = require('../utils/erreur-api');

const Formation = models.Formation;
const Inscription = models.Inscription;

async function inscrire(apprenantId, formationId) {
  if (!formationId) {
    throw new ErreurApi(400, 'Formation invalide.');
  }

  if (!mongoose.isValidObjectId(formationId)) {
    throw new ErreurApi(400, 'Formation invalide.');
  }

  const formation = await Formation.findOne({ _id: formationId, statut: 'PUBLIEE' });

  if (!formation) {
    throw new ErreurApi(404, 'Formation introuvable.');
  }

  // Une formation gratuite n'a pas de paiement : l'accès est ouvert tout de suite.
  const statut = formation.prix === 0 ? 'ACTIVE' : 'EN_ATTENTE_PAIEMENT';

  const existante = await Inscription.findOne({ apprenantId: apprenantId, formationId: formationId });

  if (existante) {
    if (existante.statut !== 'ANNULEE') {
      throw new ErreurApi(409, 'Vous êtes déjà inscrit à cette formation.');
    }

    existante.statut = statut;
    existante.dateInscription = new Date();
    await existante.save();
    return existante;
  }

  const inscription = await Inscription.create({
    apprenantId: apprenantId,
    formationId: formationId,
    dateInscription: new Date(),
    statut: statut,
    paiements: [],
    chapitresConsultes: []
  });

  return inscription;
}

function trouverDernierConsulte(consultes) {
  let dernier = null;

  for (let i = 0; i < consultes.length; i++) {
    if (dernier === null) {
      dernier = consultes[i];
    } else {
      const dateActuelle = new Date(consultes[i].dateDerniereConsultation);
      const dateDernier = new Date(dernier.dateDerniereConsultation);
      if (dateActuelle > dateDernier) {
        dernier = consultes[i];
      }
    }
  }

  return dernier;
}

function compterTermines(consultes) {
  let total = 0;

  for (let i = 0; i < consultes.length; i++) {
    if (consultes[i].dateTerminaison) {
      total = total + 1;
    }
  }

  return total;
}

function trouverChapitre(chapitres, chapitreId) {
  for (let i = 0; i < chapitres.length; i++) {
    if (chapitres[i]._id.toString() === chapitreId.toString()) {
      return { id: chapitres[i]._id, titre: chapitres[i].titre };
    }
  }

  return null;
}

async function mesInscriptions(apprenantId) {
  const inscriptions = await Inscription.find({
    apprenantId: apprenantId,
    statut: { $ne: 'ANNULEE' }
  });
  // Tri en mémoire : Cosmos DB refuse un tri sur un champ sans index (dateInscription).
  inscriptions.sort((a, b) => new Date(b.dateInscription) - new Date(a.dateInscription));

  const ids = [];
  for (let i = 0; i < inscriptions.length; i++) {
    ids.push(inscriptions[i].formationId);
  }

  const formations = await Formation.find({ _id: { $in: ids } }).select('titre prix image chapitres');

  const formationParId = {};
  for (let j = 0; j < formations.length; j++) {
    formationParId[formations[j]._id.toString()] = formations[j];
  }

  const resultat = [];

  for (let i = 0; i < inscriptions.length; i++) {
    const inscription = inscriptions[i];
    const formation = formationParId[inscription.formationId.toString()];

    if (formation) {
      const chapitres = formation.chapitres || [];
      const consultes = inscription.chapitresConsultes || [];

      const dernier = trouverDernierConsulte(consultes);
      let dernierChapitre = null;

      if (dernier) {
        dernierChapitre = trouverChapitre(chapitres, dernier.chapitreId);
      }

      resultat.push({
        inscriptionId: inscription._id,
        formationId: formation._id,
        titre: formation.titre,
        image: formation.image || null,
        prix: formation.prix,
        statut: inscription.statut,
        dateInscription: inscription.dateInscription,
        dernierChapitre: dernierChapitre,
        chapitresTermines: compterTermines(consultes),
        totalChapitres: chapitres.length
      });
    }
  }

  return resultat;
}

module.exports = { inscrire, mesInscriptions };