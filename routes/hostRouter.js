const express = require("express");

const controller = require('../controllers/hostController');
const { checkAuth, checkHost } = require("../controllers/authController");
const uploadImage = require("../middleware/upload");

const hostRouter = express.Router()

// Login and role are checked before any file is read.
const hostOnly = [checkAuth, checkHost]

hostRouter.get("/add-home", hostOnly, controller.addHome)
hostRouter.post("/add-home", hostOnly, uploadImage, controller.homeRules, controller.postHome)
hostRouter.get("/editHome/:homeId", hostOnly, controller.editHome)
hostRouter.post("/editHome", hostOnly, uploadImage, controller.homeRules, controller.posteditHome)
hostRouter.get("/listedHomes", hostOnly, controller.getlistedHomes)
hostRouter.post("/deleteHome/:homeId", hostOnly, controller.postdeleteHome)

module.exports = hostRouter
