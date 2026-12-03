from fastapi import APIRouter, Depends, Request
from fastapi.templating import Jinja2Templates
from fastapi.responses import RedirectResponse

from app.dependencies import require_dispatcher, require_admin
from app.models.user import User

router = APIRouter(tags=["pages"])
templates = Jinja2Templates(directory="app/templates")


@router.get("/")
def root():
    return RedirectResponse(url="/login", status_code=302)


@router.get("/login")
def login_page(request: Request):
    return templates.TemplateResponse("login.html", {"request": request})


# DISPATCHER & ADMIN ROUTES 

@router.get("/dashboard")
def dashboard_page(request: Request, user: User = Depends(require_dispatcher)):
    return templates.TemplateResponse("dashboard.html", {
        "request": request, 
        "active": "dashboard",
        "user_role": user.role
    })


@router.get("/plan/new")
def new_plan_page(request: Request, user: User = Depends(require_dispatcher)):
    return templates.TemplateResponse("new_plan.html", {
        "request": request, 
        "active": "new_plan",
        "user_role": user.role
    })


@router.get("/staging")
def staging_page(request: Request, user: User = Depends(require_dispatcher)):
    return templates.TemplateResponse("staging.html", {
        "request": request, 
        "active": "staging",
        "user_role": user.role
    })


@router.get("/plans/draft/view")
def draft_view(request: Request, user: User = Depends(require_dispatcher)):
    return templates.TemplateResponse("plan_draft.html", {
        "request": request, 
        "active": "draft",
        "user_role": user.role
    })


@router.get("/plans/approved")
def approved_plan_page(request: Request, user: User = Depends(require_dispatcher)):
    return templates.TemplateResponse("plan_approved.html", {
        "request": request, 
        "active": "approved",
        "user_role": user.role
    })


@router.get("/plans/history")
def saved_view(request: Request, user: User = Depends(require_dispatcher)):
    return templates.TemplateResponse("plans_saved.html", {
        "request": request, 
        "active": "saved",
        "user_role": user.role
    })


#ADMIN ONLY ROUTES

@router.get("/admin/customers")
def admin_customers(request: Request, user: User = Depends(require_admin)):
    return templates.TemplateResponse("admin_cust.html", {
        "request": request, 
        "active": "admin",
        "user_role": user.role
    })


@router.get("/admin/trucks")
def admin_trucks(request: Request, user: User = Depends(require_admin)):
    return templates.TemplateResponse("admin_trucks.html", {
        "request": request, 
        "active": "admin",
        "user_role": user.role
    })


@router.get("/admin/users")
def admin_users(request: Request, user: User = Depends(require_admin)):
    return templates.TemplateResponse("admin_users.html", {
        "request": request, 
        "active": "admin",
        "user_role": user.role
    })