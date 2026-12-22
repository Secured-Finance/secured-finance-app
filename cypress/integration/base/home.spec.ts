/// <reference types="cypress" />

describe('The Home Page', () => {
    beforeEach(() => {
        cy.visit('/');
    });

    const lendingPage = '[data-testid="lending-page"]';
    const trading = '[data-cy="header"] a[data-cy="trading"]';
    const stats = '[data-cy="header"] a[data-cy="terminal"]';

    it('displays the header with the links and the lending page', () => {
        cy.get('[data-cy="header"]').should('be.visible');
        cy.get(trading)
            .should('be.visible')
            .and('contain.text', 'Fixed Income')
            .and('have.attr', 'href', '/');
        cy.get(stats)
            .should('be.visible')
            .and('contain.text', 'Stats')
            .and('have.attr', 'href')
            .and('match', /^\/stats\/?$/);
        cy.get('[data-cy="header"] a[data-cy="history"]')
            .should('be.visible')
            .and('contain.text', 'Portfolio')
            .and('have.attr', 'href')
            .and('match', /^\/portfolio\/?$/);
        cy.get('[data-cy="wallet"]').should('be.visible');
        cy.get(lendingPage, { timeout: 20000 }).should('be.visible');
    });

    it('navigates from Fixed Income to Stats and back', () => {
        cy.get(lendingPage, { timeout: 20000 }).should('be.visible');
        cy.get(stats).click();
        cy.location('pathname').should('match', /^\/stats\/?$/);
        cy.get('[data-testid="stats-page"]', { timeout: 20000 })
            .should('be.visible')
            .and('contain.text', 'Stats');
        cy.get(lendingPage).should('not.exist');
        cy.get(trading).click();
        cy.location('pathname').should('eq', '/');
        cy.get(lendingPage, { timeout: 20000 }).should('be.visible');
        cy.get('[data-testid="stats-page"]').should('not.exist');

        cy.go('back');
        cy.location('pathname').should('match', /^\/stats\/?$/);
        cy.get('[data-testid="stats-page"]', { timeout: 20000 }).should(
            'be.visible'
        );
        cy.go('back');
        cy.location('pathname').should('eq', '/');
        cy.get(lendingPage, { timeout: 20000 }).should('be.visible');
    });

    it.skip('display one wallet provider when clicking unlocking wallet', () => {
        cy.get('[data-cy="wallet"]').click();
        cy.get('[data-cy="modal"]').should('be.visible');
        cy.get('[data-cy="radio-group"]').should('be.visible');

        cy.get('[data-cy="radio-group"]')
            .children()
            .should('have.length', 1)
            .and(radioList => {
                chai.expect(
                    radioList.get(0).textContent,
                    'Metamask button'
                ).to.be.equal('Metamask');
            })
            .and(radioList => {
                radioList.get(0).click();
            });

        cy.get('[data-testid="dialog-action-button"]')
            .should('be.visible')
            .click();
    });
});
