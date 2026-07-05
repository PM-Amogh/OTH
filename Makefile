.PHONY: up down restart logs build clean test

up:
	docker-compose up -d

down:
	docker-compose down

restart:
	docker-compose restart

logs:
	docker-compose logs -f

build:
	docker-compose build

clean:
	docker-compose down -v
	rm -rf frontend/dist backend/dist

test:
	docker-compose exec backend npm test
	docker-compose exec ingestion python -m pytest
	docker-compose exec anomaly-detection python -m pytest

install:
	cd frontend && npm install
	cd backend && npm install
	cd ingestion && pip install -r requirements.txt
	cd anomaly-detection && pip install -r requirements.txt

lint:
	cd frontend && npm run lint
	cd backend && npm run lint

migrate:
	docker-compose exec backend node scripts/migrateDb.js

seed:
	docker-compose exec backend node scripts/seedDb.js
