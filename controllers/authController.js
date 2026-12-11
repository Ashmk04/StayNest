const { check, validationResult } = require("express-validator")
const bcrypt = require("bcryptjs")
const User = require("../models/user")

exports.getlogin = (req, res, next) => {
    res.render("auth/login",{
        pageTitle: "Login",
        currentPage: "login",
        isLoggedin: false,
        oldInput: [],

    })
}

const renderLoginError = (res, email) => {
    res.status(422).render("auth/login", {
        pageTitle: "Login",
        currentPage: "login",
        isLoggedin: false,
        errorMessages: ["Invalid user or password"],
        oldInput: {email},
    })
}

exports.postlogin = async (req, res, next) =>{
    const {email, password} = req.body || {}

    // Rejects missing values and objects such as email[$ne]=x
    if(typeof email !== "string" || typeof password !== "string"){
        return renderLoginError(res, "")
    }

    // Signup stores the normalized email, so search for that form too.
    await check("email").normalizeEmail().run(req)
    const emails = [email, req.body.email].filter(Boolean)

    const user = await User.findOne({email: {$in: emails}})
    if(!user){
        return renderLoginError(res, email)
    }

    // Signup trims the password before hashing it.
    const isMatch = await bcrypt.compare(password.trim(), user.password)
    if(!isMatch){
        return renderLoginError(res, email)
    }

    // A new session ID on login prevents session fixation.
    req.session.regenerate((err) => {
        if(err){
            return next(err)
        }
        req.session.isLoggedin = true
        req.session.userId = user._id.toString()
        res.redirect("/")
    })
}

exports.postlogout =(req, res, next) =>{
    req.session.isLoggedin = false
    
    
    req.session.destroy((err)=>{
        if(err){
            return next(err)
        }
        res.clearCookie("connect.sid")
        res.redirect("/login")
    })
}

exports.checkAuth = (req, res, next) =>{
    if(req.isLoggedin){
        next()
    }else{
        res.redirect("/login")
    }
}

// Use after checkAuth.
exports.checkHost = (req, res, next) =>{
    if(req.user.userType === "host"){
        next()
    }else{
        res.status(403).send("Only hosts can manage listings")
    }
}

exports.getsignUp = (req, res, next)=>{
    res.render("auth/signup",{
        pageTitle: "signUp",
        currentPage: "signup",
        isLoggedin: false,
        oldInput: [],
    })
}

exports.postsignUp = [
    check("firstName")
        .notEmpty()
        .withMessage("first name is required")
        .trim()
        .matches(/^[a-zA-Z\s]+$/)
        .withMessage("first name can only contains letters"),

    check("lastName")
        .notEmpty()
        .withMessage("last name is required")
        .trim()
        .matches(/^[a-zA-Z\s]+$/)
        .withMessage("last name can only contains letters"),

    check("email")
        .isEmail()
        .withMessage("please enter a valid email")
        .bail()
        .normalizeEmail()
        .custom(async (email) => {
            if(await User.exists({email})){
                throw new Error("an account with this email already exists")
            }
            return true
        }),

    check("password")
        .trim()
        .isLength({min: 8})
        .withMessage("password must be at least 8 characters long")
        .matches(/[A-Z]/)
        .withMessage("Password must contain at least one uppercase letter")
        .matches(/[a-z]/)
        .withMessage("Password must contain at least one lowercase letter")
        .matches(/[@$!%*?&]/)
        .withMessage("Password must contain at least one special character"),

    check("confirmPassword")
        .trim()
        .custom((value, {req}) =>{
            if(value !== req.body.password){
                throw new Error("password do not match");
            }
            return true
        }),
    
    check("userType")
        .notEmpty()
        .withMessage("user type is required")
        .isIn(["guest", "host"])
        .withMessage("invalid user"),

    check("terms")
        .notEmpty()
        .withMessage("you must accept terms and conditions")
        .custom((value) =>{
            if(value !== "on"){
                throw new Error("you must accept terms and conditions")
            }
            return true
        }),

    async (req, res, next)=>{

        const {firstName, lastName, email, password, userType} = req.body
        const errors = validationResult(req)

        if(!errors.isEmpty()){
            return res.status(422).render("auth/signup", {
                pageTitle: 'signUp',
                currentPage: "signup",
                isLoggedin: false,
                errorMessages: errors.array().map(err => err.msg),
                oldInput: {
                    firstName,
                    lastName, 
                    email, 
                    userType
                },
            })
        }
        const hashedPassword = await bcrypt.hash(password, 12)
        await User.create({firstName, lastName, email, password: hashedPassword, userType})
        res.redirect("/login")
    }
]
