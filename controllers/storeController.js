const { isObjectIdOrHexString } = require('mongoose');
const Booking = require('../models/booking');
const Home = require('../models/home');
const User = require('../models/user');
const { error404 } = require('./errorController');

const findHome = (id) => isObjectIdOrHexString(id) ? Home.findById(id) : null;

// Returns a Date only for a real calendar date written as YYYY-MM-DD.
const parseDate = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
        return null;
    }
    const date = new Date(value);
    return !isNaN(date) && date.toISOString().startsWith(value) ? date : null;
};

exports.getStayNest = async (req, res, next) => {
    const registeredHomes = await Home.find()

    res.render("store/StayNest",{
        registeredHomes,
        pageTitle: "StayNest",
        currentPage: "StayNest",
    })
}

exports.getStayNestHomes = async (req, res, next) => {
    const registeredHomes = await Home.find()

    res.render("store/StayNestHomes", {
        registeredHomes,
        pageTitle: "StayNestHomes",
        currentPage: "Homes",
    })
}

exports.getbookings = async (req, res, next) => {
    try {

        const bookings = await Booking.find({
            guest: req.user._id
        })
        .populate("home")
        .sort({ checkIn: 1 })
        .lean();

        res.render("store/bookings/my-bookings", {
            bookings,
            pageTitle: "My Bookings",
            currentPage: "bookings"
        });

    } catch (error) {
        next(error);
    }
}

exports.postbookingCancel = async (req, res, next) =>{
    try{
        if(!isObjectIdOrHexString(req.params.id)){
            return error404(req, res)
        }

        const booking = await Booking.findOne({
            _id: req.params.id,
            guest: req.user._id
        })

        if(!booking){
            return error404(req, res)
        }

        if(booking.status === "cancelled"){
            return res.redirect("/my-bookings");
        }

        booking.status = "cancelled"

        await booking.save()

        res.redirect("/my-bookings")

    }catch(err){
        next(err)
    }
}

const renderBookingForm = (res, home, errorMessages = []) => {
    res.status(errorMessages.length ? 400 : 200).render("store/bookings/booking-form", {
        pageTitle: "My Bookings",
        currentPage: "Bookings",
        home,
        errorMessages
    })
}

exports.getbookingForm = async (req, res, next) => {
    const home = await findHome(req.params.id)

    if(!home){
        return error404(req, res)
    }

    renderBookingForm(res, home)
}

exports.postbookingForm = async (req, res, next) => {
    const {homeId, checkIn, checkOut} = req.body || {}
    const home = await findHome(homeId)

    if(!home){
        return error404(req, res)
    }

    const start = parseDate(checkIn)
    const end = parseDate(checkOut)

    if(!start || !end){
        return renderBookingForm(res, home, ["Please choose valid check-in and check-out dates"])
    }

    // Same UTC date that the form uses for its "min" attribute
    const today = new Date(new Date().toISOString().split("T")[0])

    if(start < today){
        return renderBookingForm(res, home, ["Check-in date cannot be in the past."])
    }

    if(end <= start){
        return renderBookingForm(res, home, ["Check-out must be after check-in"])
    }

    const existingBooking = await Booking.findOne({
        home: home._id,
        status: "confirmed",
        checkIn: {$lt: end},
        checkOut: {$gt: start}
    })

    if(existingBooking){
        return renderBookingForm(res, home, ["This home is already booked for the selected dates."])
    }

    const millisecondsPerDay = 1000 * 60 * 60 * 24

    const nights = Math.ceil( (end - start) / millisecondsPerDay )

    const totalPrice = nights * home.price

    const booking = await Booking.create({
        home: home._id,
        guest: req.user._id,

        homeTitle: home.houseName,
        homePrice: home.price,
        homeImage: home.image,
        homeLocation: home.location,

        checkIn: start,
        checkOut: end,
        nights,
        totalPrice,
        status: "confirmed"
    });

    res.redirect(`/bookings/booking-confirmation/${booking._id}`);
}

exports.getBookingConfirmation = async (req, res, next) => {
    try {
        if (!isObjectIdOrHexString(req.params.bookingId)) {
            return res.status(404).send("Booking not found");
        }

        const booking = await Booking.findOne({
            _id: req.params.bookingId,
            guest: req.user._id
        })
        .populate("guest")
        .lean();

        if (!booking) {
            return res.status(404).send("Booking not found");
        }

        res.render("store/bookings/booking-confirmation", {
            booking,
            pageTitle: "Booking Confirmed",
            currentPage: "bookings"
        });

    } catch (error) {
        next(error);
    }
};

exports.getfavHomes = async (req, res, next) => {
    const user = await User.findById(req.user._id).select("-password").populate("favourites").lean()
    res.render("store/favHomes", {
        favouriteHomes: user.favourites,
        pageTitle: "favourites",
        currentPage: "Favourite",
        
    })
}

exports.postfavourites = async (req, res, next) => {
    const home = await findHome(req.body?.id)

    if (!home) {
        return error404(req, res)
    }

    await User.findByIdAndUpdate(req.user._id,{
        $addToSet:{
            favourites: home._id
        }
    })
    res.redirect("/favHomes")
}

exports.postdeleteFavouriteHome = async (req, res, next)=>{
    const homeId = req.params.id

    if (!isObjectIdOrHexString(homeId)) {
        return error404(req, res)
    }

    await User.findByIdAndUpdate(req.user._id,{
        $pull:{
            favourites: homeId
        }
    })
    res.redirect("/favHomes")
}

exports.gethomeDetails = async (req, res, next) => {
    const home = await findHome(req.params.id)

    if(!home){
        return res.redirect("/StayNestHomes")
    }

    res.render("store/homeDetails", {
        home,
        pageTitle: "homeDetails",
        currentPage: "Homes",
    })
}
