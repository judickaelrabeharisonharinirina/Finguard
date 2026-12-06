pipeline {
  agent any

  environment {
    COMPOSE_FILE = "docker-compose.yml"
    DOCKERHUB_USER = "judickael040"
    IMAGE_TAG = "${env.BUILD_NUMBER}"
  }

  stages {
    stage('Checkout') {
      steps {
        checkout scm
      }
    }

    stage('Tests') {
      steps {
        sh '''
          python3 -m py_compile $(find api -name "*.py")
        '''
      }
    }

    stage('Build') {
      steps {
        sh '''
          docker-compose -f ${COMPOSE_FILE} build api-database
        '''
      }
    }

    stage('Push to Docker Hub') {
      steps {
        withCredentials([usernamePassword(credentialsId: 'dockerhub-creds', usernameVariable: 'DH_USER', passwordVariable: 'DH_PASS')]) {
          sh '''
            echo "$DH_PASS" | docker login -u "$DH_USER" --password-stdin

            # Exemple avec le service api-database (adapte le nom d'image selon ton compose / Dockerfile)
            docker tag ${COMPOSE_FILE%.yml}_api-database:latest ${DH_USER}/finguard-api-database:${IMAGE_TAG}
            docker tag ${COMPOSE_FILE%.yml}_api-database:latest ${DH_USER}/finguard-api-database:latest

            docker push ${DH_USER}/finguard-api-database:${IMAGE_TAG}
            docker push ${DH_USER}/finguard-api-database:latest

            docker logout
          '''
        }
      }
    }

    stage('Deploy') {
      steps {
        sh '''
          docker-compose -f ${COMPOSE_FILE} up -d --force-recreate api-database
        '''
      }
    }

    stage('Health Check') {
      steps {
        sh '''
          sleep 3
          curl -fsS http://host.docker.internal:8003/status || true
        '''
      }
    }
  }
}