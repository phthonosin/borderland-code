import os

from flask import Flask

from config import (
    ADMIN_PASSWORD,
    ADMIN_TOTP_ISSUER,
    ADMIN_TOTP_SECRET,
    DATA_DIR,
    DB_PATH,
    DOWNLOADS_DIR,
    SECRET_KEY,
)
from app.db import close_db, init_db


def create_app(test_config=None) -> Flask:
    app = Flask(__name__)
    app.config.update(
        SECRET_KEY=SECRET_KEY,
        DB_PATH=DB_PATH,
        DOWNLOADS_DIR=DOWNLOADS_DIR,
        ADMIN_PASSWORD=ADMIN_PASSWORD,
        ADMIN_TOTP_SECRET=ADMIN_TOTP_SECRET,
        ADMIN_TOTP_ISSUER=ADMIN_TOTP_ISSUER,
    )
    if test_config:
        app.config.update(test_config)

    os.makedirs(os.path.dirname(app.config["DB_PATH"]), exist_ok=True)
    init_db(app.config["DB_PATH"])

    app.teardown_appcontext(close_db)

    from app.routes import admin_bp, bp
    app.register_blueprint(bp)
    app.register_blueprint(admin_bp, url_prefix="/admin")

    @app.after_request
    def _static_cors(response):
        # Allow standalone challenge apps (ports 5001-5008) to reuse the
        # platform's fonts and arena background assets seamlessly.
        from flask import request
        if request.path.startswith("/static/"):
            response.headers["Access-Control-Allow-Origin"] = "*"
        return response

    return app
