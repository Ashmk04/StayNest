const { check, validationResult } = require("express-validator")
const { isObjectIdOrHexString } = require("mongoose")

const Home = require('../models/home')
const Booking = require('../models/booking')
const uploadToCloudinary = require("../utils/cloudinary")
const { removeImage } = uploadToCloudinary

const FIELDS = ["houseName", "contact", "price", "location", "rating", "description"]

const pickFields = (body = {}) =>
    Object.fromEntries(FIELDS.map(field => [field, body[field]]))

// Repeated fields arrive as arrays; only plain text is accepted.
const textField = (name, message) =>
    check(name)
        .custom(value => typeof value === "string")
        .withMessage(message)
        .bail()
        .trim()
        .notEmpty()
        .withMessage(message)
        .bail()

exports.homeRules = [
    textField("houseName", "Home name is required")
        .isLength({ max: 100 })
        .withMessage("Home name must be 100 characters or fewer"),

    textField("contact", "Contact number is required")
        .matches(/^\d{7,15}$/)
        .withMessage("Contact number must be 7 to 15 digits"),

    textField("price", "Price is required")
        .isFloat({ min: 0 })
        .withMessage("Price must be zero or more"),

    textField("location", "Location is required")
        .isLength({ max: 200 })
        .withMessage("Location must be 200 characters or fewer"),

    textField("rating", "Rating is required")
        .isFloat({ min: 0, max: 5 })
        .withMessage("Rating must be between 0 and 5"),

    textField("description", "Description is required")
        .isLength({ max: 2000 })
        .withMessage("Description must be 2000 characters or fewer"),
]

const formErrors = (req) => {
    const errors = validationResult(req).array().map(error => error.msg)

    if (req.uploadError) {
        errors.push(req.uploadError)
    }

    return errors
}

const renderHomeForm = (res, { home, errorMessages, oldInput }) => {
    res.status(422).render("host/editHome", {
        pageTitle: home ? "Edit Home" : "Register Home",
        currentPage: "add-home",
        editing: Boolean(home),
        home,
        errorMessages,
        oldInput
    })
}

// An image is kept while a booking still shows it.
const removeUnusedImage = async (image) => {
    if (image && !(await Booking.exists({ homeImage: image }))) {
        await removeImage(image)
    }
}

const findOwnHome = (homeId, ownerId) =>
    isObjectIdOrHexString(homeId)
        ? Home.findOne({ _id: homeId, owner: ownerId })
        : null

exports.addHome = (req, res, next)=>{
    res.render("host/editHome", {
        pageTitle : "Register Home",
        currentPage : "add-home",
        editing: false,
        oldInput: []
    })
}

exports.postHome = async (req, res, next)=>{
    const errorMessages = formErrors(req)

    if (!req.file && !req.uploadError) {
        errorMessages.push("Please choose an image")
    }

    if (errorMessages.length > 0) {
        return renderHomeForm(res, { errorMessages, oldInput: pickFields(req.body) })
    }

    const result = await uploadToCloudinary(req.file.buffer)

    await Home.create({
        ...pickFields(req.body),
        image: result.secure_url,
        owner: req.user._id
    })

    res.redirect("/listedHomes")
}

exports.editHome = async (req, res, next)=>{
    const home = await findOwnHome(req.params.homeId, req.user._id)?.lean()

    if (!home) {
        return res.redirect("/listedHomes")
    }

    res.render("host/editHome", {
        home,
        pageTitle: "Edit Home",
        currentPage: "add-home",
        editing: req.query.editing === "true",
        oldInput: []
    })
}

exports.posteditHome = async (req, res, next)=>{
    const home = await findOwnHome(req.body?._id, req.user._id)

    if (!home) {
        return res.status(403).send("You are not authorized to edit this home")
    }

    const errorMessages = formErrors(req)

    if (errorMessages.length > 0) {
        return renderHomeForm(res, {
            home: home.toObject(),
            errorMessages,
            oldInput: pickFields(req.body)
        })
    }

    const oldImage = home.image
    home.set(pickFields(req.body))

    if (req.file) {
        const result = await uploadToCloudinary(req.file.buffer)
        home.image = result.secure_url
    }

    await home.save()

    if (req.file) {
        await removeUnusedImage(oldImage)
    }

    res.redirect("/listedHomes")
}

exports.getlistedHomes = async (req, res, next)=>{
    const homes = await Home.find({owner: req.user._id})

    res.render("host/listedHomes", {
        registeredHomes: homes,
        pageTitle : "listedHomes",
        currentPage : "listedHomes",
    })
}

exports.postdeleteHome = async (req, res, next)=>{
    const home = await findOwnHome(req.params.homeId, req.user._id)

    if (!home) {
        return res.status(404).send("Home not found")
    }

    await Home.findByIdAndDelete(home._id)
    await removeUnusedImage(home.image)

    res.redirect("/listedHomes")
}
